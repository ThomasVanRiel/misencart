import { and, asc, eq, inArray, isNotNull, isNull, lt } from 'drizzle-orm';
import type { Db } from '../db/client';
import { events, itemStats, listEntries, shops, trips } from '../db/schema';
import { TRIP_IDLE_MS } from '../learning/config';
import { finalTicks, learnTrip, suggestShop, type OrderStats } from '../learning/order';
import { listShopId, shopsFor } from '../shops/shops';
import { logEvent, mergeInto, type Actor, type Tx } from './mutations';

type Reader = Db | Tx;

export function openTrip(db: Reader, listId: number) {
	return db
		.select()
		.from(trips)
		.where(and(eq(trips.listId, listId), isNull(trips.endedAt)))
		.get();
}

/** Start shopping, or join the trip already open on this list (two people in one shop). */
export function startTrip(tx: Tx, actor: Actor, listId: number, now = new Date()): number {
	closeStaleTrips(tx, actor, now);
	const existing = openTrip(tx, listId);
	if (existing) return existing.id;
	const shopId = listShopId(tx, listId);
	const id = tx
		.insert(trips)
		.values({ listId, shopId, startedAt: now.toISOString(), lastActivityAt: now.toISOString() })
		.returning({ id: trips.id })
		.get().id;
	logEvent(tx, actor, 'trip_started', { listId, tripId: id, payload: { shopId } });
	return id;
}

/** Trips nobody ticked in for TRIP_IDLE_MS end by themselves, as of their last activity. */
export function closeStaleTrips(tx: Tx, actor: Actor, now = new Date()): void {
	const cutoff = new Date(now.getTime() - TRIP_IDLE_MS).toISOString();
	const stale = tx
		.select()
		.from(trips)
		.where(and(isNull(trips.endedAt), lt(trips.lastActivityAt, cutoff)))
		.all();
	for (const t of stale) endTrip(tx, actor, t.id, new Date(t.lastActivityAt));
}

export function touchTrip(tx: Tx, tripId: number, at: string): void {
	tx.update(trips)
		.set({ lastActivityAt: at })
		.where(and(eq(trips.id, tripId), lt(trips.lastActivityAt, at)))
		.run();
}

function tripTicks(db: Reader, tripId: number) {
	const rows = db
		.select({ type: events.type, itemId: events.itemId, at: events.at })
		.from(events)
		.where(and(eq(events.tripId, tripId), inArray(events.type, ['entry_ticked', 'entry_unticked'])))
		.all();
	return finalTicks(
		rows
			.filter((r) => r.itemId !== null)
			.map((r) => ({ itemId: r.itemId!, at: Date.parse(r.at), ticked: r.type === 'entry_ticked' }))
	);
}

export function loadStats(db: Reader, shopId: number): OrderStats {
	return new Map(
		db
			.select()
			.from(itemStats)
			.where(eq(itemStats.shopId, shopId))
			.all()
			.map((s) => [s.itemId, { pos: s.orderPos, weight: s.orderWeight, gap: s.gapScore }])
	);
}

function saveStats(tx: Tx, shopId: number, stats: OrderStats, itemIds: number[]): void {
	const now = new Date().toISOString();
	for (const itemId of itemIds) {
		const s = stats.get(itemId);
		if (!s) continue;
		tx.insert(itemStats)
			.values({
				itemId,
				shopId,
				orderPos: s.pos,
				orderWeight: s.weight,
				gapScore: s.gap,
				updatedAt: now
			})
			.onConflictDoUpdate({
				target: [itemStats.itemId, itemStats.shopId],
				set: { orderPos: s.pos, orderWeight: s.weight, gapScore: s.gap, updatedAt: now }
			})
			.run();
	}
}

/**
 * "Klaar met winkelen" (or idle timeout): not-bought items go back on the list (keeping their
 * reason for display), and the trip teaches its shop's walking order unless it looks
 * batch-ticked. When the order fits another shop much better, `suggestShop` names it (asked
 * once, after the trip: "Was je in …?").
 */
export function endTrip(
	tx: Tx,
	actor: Actor,
	tripId: number,
	endedAt = new Date()
): { learned: boolean; suggestShop?: number } {
	const trip = tx.select().from(trips).where(eq(trips.id, tripId)).get();
	if (!trip || trip.endedAt) return { learned: false };

	const notBought = tx
		.select()
		.from(listEntries)
		.where(and(eq(listEntries.listId, trip.listId), eq(listEntries.status, 'not_bought')))
		.all();
	for (const entry of notBought) {
		const open = tx
			.select()
			.from(listEntries)
			.where(
				and(
					eq(listEntries.listId, entry.listId),
					eq(listEntries.itemId, entry.itemId),
					eq(listEntries.status, 'open')
				)
			)
			.get();
		if (open) mergeInto(tx, entry, open);
		else tx.update(listEntries).set({ status: 'open' }).where(eq(listEntries.id, entry.id)).run();
	}

	const ticks = tripTicks(tx, tripId);
	const shopId = trip.shopId ?? listShopId(tx, trip.listId);
	const before = loadStats(tx, shopId);
	// judged before this trip is learned, which would pull the shop's order towards it
	const others = shopsFor(tx, trip.listId).filter((s) => s.id !== shopId);
	const suggested = others.length
		? suggestShop(
				ticks,
				before,
				others.map((s) => ({ id: s.id, stats: loadStats(tx, s.id) }))
			)
		: null;
	const { stats, used } = learnTrip(before, ticks);
	if (used)
		saveStats(
			tx,
			shopId,
			stats,
			ticks.map((t) => t.itemId)
		);

	tx.update(trips)
		.set({ endedAt: endedAt.toISOString(), discarded: !used, shopId })
		.where(eq(trips.id, tripId))
		.run();
	logEvent(tx, actor, 'trip_ended', {
		listId: trip.listId,
		tripId,
		payload: { ticks: ticks.length, learned: used, shopId, suggestShop: suggested }
	});
	return suggested ? { learned: used, suggestShop: suggested } : { learned: used };
}

/**
 * Rebuild item_stats (walking order per shop) from all finished trips and manual nudges
 * ("Producten opruimen"), in the order they happened.
 */
export function recomputeOrder(db: Db): { trips: number; used: number } {
	return db.transaction((tx) => recomputeOrderTx(tx));
}

export function recomputeOrderTx(tx: Tx): { trips: number; used: number } {
	tx.delete(itemStats).run();
	// trips and nudges from before shops: the list's own unnamed shop
	const home = new Map(
		tx
			.select({ id: shops.id, listId: shops.homeListId })
			.from(shops)
			.all()
			.filter((s) => s.listId !== null)
			.map((s) => [s.listId!, s.id])
	);
	const finished = tx
		.select()
		.from(trips)
		.where(isNotNull(trips.endedAt))
		.all()
		.map((t) => ({ kind: 'trip' as const, at: t.endedAt!, trip: t }));
	const nudges = tx
		.select({
			at: events.at,
			listId: events.listId,
			itemId: events.itemId,
			payload: events.payload
		})
		.from(events)
		.where(eq(events.type, 'order_nudged'))
		.orderBy(asc(events.id))
		.all()
		.map((n) => ({ kind: 'nudge' as const, at: n.at, nudge: n }));
	const steps = [...finished, ...nudges].sort((a, b) => a.at.localeCompare(b.at));

	const perShop = new Map<number, OrderStats>();
	const statsFor = (shopId: number) => perShop.get(shopId) ?? (new Map() as OrderStats);
	let used = 0;
	for (const step of steps) {
		if (step.kind === 'trip') {
			const t = step.trip;
			const shopId = t.shopId ?? home.get(t.listId);
			if (!shopId) continue;
			const result = learnTrip(statsFor(shopId), tripTicks(tx, t.id));
			perShop.set(shopId, result.stats);
			if (result.used) used++;
			tx.update(trips).set({ discarded: !result.used }).where(eq(trips.id, t.id)).run();
		} else {
			const { listId, itemId } = step.nudge;
			const payload = step.nudge.payload as { pos?: unknown; shopId?: unknown } | null;
			const pos = payload?.pos;
			const shopId = typeof payload?.shopId === 'number' ? payload.shopId : home.get(listId ?? 0);
			if (!shopId || !itemId || typeof pos !== 'number') continue;
			const stats = new Map(statsFor(shopId));
			const prev = stats.get(itemId);
			stats.set(itemId, { pos, weight: Math.max(1, prev?.weight ?? 0), gap: prev?.gap ?? 0 });
			perShop.set(shopId, stats);
		}
	}
	for (const [shopId, stats] of perShop) saveStats(tx, shopId, stats, [...stats.keys()]);
	return { trips: finished.length, used };
}

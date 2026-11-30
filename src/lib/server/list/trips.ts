import { and, asc, eq, inArray, isNotNull, isNull, lt } from 'drizzle-orm';
import type { Db } from '../db/client';
import { events, itemStats, listEntries, trips } from '../db/schema';
import { TRIP_IDLE_MS } from '../learning/config';
import { finalTicks, learnTrip, type OrderStats } from '../learning/order';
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
	const id = tx
		.insert(trips)
		.values({ listId, startedAt: now.toISOString(), lastActivityAt: now.toISOString() })
		.returning({ id: trips.id })
		.get().id;
	logEvent(tx, actor, 'trip_started', { listId, tripId: id });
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

function loadStats(db: Reader, listId: number): OrderStats {
	return new Map(
		db
			.select()
			.from(itemStats)
			.where(eq(itemStats.listId, listId))
			.all()
			.map((s) => [s.itemId, { pos: s.orderPos, weight: s.orderWeight, gap: s.gapScore }])
	);
}

function saveStats(tx: Tx, listId: number, stats: OrderStats, itemIds: number[]): void {
	const now = new Date().toISOString();
	for (const itemId of itemIds) {
		const s = stats.get(itemId);
		if (!s) continue;
		tx.insert(itemStats)
			.values({
				itemId,
				listId,
				orderPos: s.pos,
				orderWeight: s.weight,
				gapScore: s.gap,
				updatedAt: now
			})
			.onConflictDoUpdate({
				target: [itemStats.itemId, itemStats.listId],
				set: { orderPos: s.pos, orderWeight: s.weight, gapScore: s.gap, updatedAt: now }
			})
			.run();
	}
}

/**
 * "Klaar met winkelen" (or idle timeout): not-bought items go back on the list (keeping their
 * reason for display), and the trip teaches the walking order unless it looks batch-ticked.
 */
export function endTrip(
	tx: Tx,
	actor: Actor,
	tripId: number,
	endedAt = new Date()
): { learned: boolean } {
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
	const { stats, used } = learnTrip(loadStats(tx, trip.listId), ticks);
	if (used)
		saveStats(
			tx,
			trip.listId,
			stats,
			ticks.map((t) => t.itemId)
		);

	tx.update(trips)
		.set({ endedAt: endedAt.toISOString(), discarded: !used })
		.where(eq(trips.id, tripId))
		.run();
	logEvent(tx, actor, 'trip_ended', {
		listId: trip.listId,
		tripId,
		payload: { ticks: ticks.length, learned: used }
	});
	return { learned: used };
}

/** Rebuild item_stats (walking order) from all finished trips, oldest first. */
/**
 * Rebuild item_stats (walking order) from all finished trips and manual nudges ("Producten
 * opruimen"), in the order they happened.
 */
export function recomputeOrder(db: Db): { trips: number; used: number } {
	return db.transaction((tx) => {
		tx.delete(itemStats).run();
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

		const perList = new Map<number, OrderStats>();
		const statsFor = (listId: number) => perList.get(listId) ?? (new Map() as OrderStats);
		let used = 0;
		for (const step of steps) {
			if (step.kind === 'trip') {
				const t = step.trip;
				const result = learnTrip(statsFor(t.listId), tripTicks(tx, t.id));
				perList.set(t.listId, result.stats);
				if (result.used) used++;
				tx.update(trips).set({ discarded: !result.used }).where(eq(trips.id, t.id)).run();
			} else {
				const { listId, itemId, payload } = step.nudge;
				const pos = (payload as { pos?: unknown } | null)?.pos;
				if (!listId || !itemId || typeof pos !== 'number') continue;
				const stats = new Map(statsFor(listId));
				const prev = stats.get(itemId);
				stats.set(itemId, { pos, weight: Math.max(1, prev?.weight ?? 0), gap: prev?.gap ?? 0 });
				perList.set(listId, stats);
			}
		}
		for (const [listId, stats] of perList) saveStats(tx, listId, stats, [...stats.keys()]);
		return { trips: finished.length, used };
	});
}

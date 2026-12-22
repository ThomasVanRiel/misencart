import { and, asc, eq, gte, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { CatalogItem, EntryView, ListSummary, ListView, RemovedView } from '../../types';
import type { Db } from '../db/client';
import {
	entrySources,
	events,
	itemAliases,
	items,
	listEntries,
	lists,
	itemStats,
	meals,
	members,
	trips
} from '../db/schema';
import {
	GAP_THRESHOLD,
	REGULAR_MAX_CHIPS,
	REGULAR_THRESHOLD,
	REGULAR_WEEKS
} from '../learning/config';
import { regularScore } from '../learning/regulars';
import { usualQty } from '../learning/usual';
import { isQty, type Qty } from '../../quantity';
import { borrowPositions, estimatePosition } from '../learning/order';
import { listShops } from '../shops/shops';
import { closeStaleTrips } from './trips';
import { activeExpiries, datedBefore } from '../week/expiry';
import type { EntryOrder } from '../../ordering';
import { countTitles, pendingCheckSummary } from '../recipes/check';
import { listRecipes } from '../recipes/recipes';
import { itemCategories, listCategories, type ItemCategory } from '../categories/categories';
import { MISSING_TRIPS } from '../learning/config';
import { missingCategories } from '../learning/missing';

/** Frequency window for search ranking. */
export const FREQ_WINDOW_DAYS = 56;

/** How long a removed entry stays under "Recent verwijderd", and how many at most. */
export const REMOVED_HOURS = 24;
export const REMOVED_MAX = 30;

export function getListView(db: Db, now = new Date()): ListView {
	// Trips nobody ticked in for an hour end by themselves (lazily, on read).
	db.transaction((tx) => closeStaleTrips(tx, { memberId: null }, now));
	const openTrips = db
		.select({
			id: trips.id,
			listId: trips.listId,
			shopId: trips.shopId,
			startedAt: trips.startedAt
		})
		.from(trips)
		.where(isNull(trips.endedAt))
		.all();

	const listRows = db
		.select({
			id: lists.id,
			kind: lists.kind,
			shopId: lists.shopId,
			// Qualified explicitly: drizzle omits table names in single-table selects.
			openCount: sql<number>`(select count(*) from list_entries e where e.list_id = "lists"."id" and e.status in ('open', 'not_bought'))`
		})
		.from(lists)
		.orderBy(asc(lists.id))
		.all();

	const entryRows = db
		.select({
			id: listEntries.id,
			listId: listEntries.listId,
			itemId: listEntries.itemId,
			name: items.name,
			qty: listEntries.qty,
			status: listEntries.status,
			notBoughtReason: listEntries.notBoughtReason,
			notBoughtAt: listEntries.notBoughtAt,
			createdAt: listEntries.createdAt
		})
		.from(listEntries)
		.innerJoin(items, eq(items.id, listEntries.itemId))
		.where(
			or(
				inArray(listEntries.status, ['open', 'not_bought']),
				// ticked during a trip still in progress: shop mode keeps them in place
				openTrips.length
					? and(
							eq(listEntries.status, 'bought'),
							sql`exists (select 1 from events ev where ev.entry_id = ${listEntries.id} and ev.type = 'entry_ticked' and ev.trip_id in (${sql.join(
								openTrips.map((t) => sql`${t.id}`),
								sql`, `
							)}))`
						)
					: undefined
			)
		)
		.orderBy(asc(listEntries.createdAt), asc(listEntries.id))
		.all();

	const sources = entryRows.length
		? db
				.select({
					entryId: entrySources.entryId,
					member: members.name,
					addedAt: entrySources.addedAt,
					mealId: entrySources.mealId,
					mealTitle: meals.title
				})
				.from(entrySources)
				.leftJoin(members, eq(members.id, entrySources.memberId))
				.leftJoin(meals, eq(meals.id, entrySources.mealId))
				.where(
					inArray(
						entrySources.entryId,
						entryRows.map((e) => e.id)
					)
				)
				.orderBy(asc(entrySources.addedAt), asc(entrySources.id))
				.all()
		: [];

	const orders = entryOrders(db, entryRows, listRows);
	const cats = itemCategories(db);
	const dates = activeExpiries(db);
	const dated = datedBefore(db);
	const entries: EntryView[] = entryRows.map(({ notBoughtReason, notBoughtAt, ...e }) => ({
		...e,
		notBought: notBoughtAt ? { at: notBoughtAt, reason: notBoughtReason } : null,
		order: orders.get(e.id)!,
		expiry: dates.has(e.itemId)
			? { date: dates.get(e.itemId)!.date, kind: dates.get(e.itemId)!.kind }
			: null,
		datedBefore: dated.get(e.itemId) ?? null,
		categoryId: cats.get(e.itemId)?.categoryId ?? null,
		lastAddedAt: e.createdAt,
		addedBy: [],
		meals: [],
		mealIds: []
	}));
	const byId = new Map(entries.map((e) => [e.id, e]));
	const titles = new Map<number, string[]>();
	for (const s of sources) {
		const entry = byId.get(s.entryId)!;
		if (s.addedAt > entry.lastAddedAt) entry.lastAddedAt = s.addedAt;
		if (s.mealId) {
			if (!entry.mealIds.includes(s.mealId)) {
				entry.mealIds.push(s.mealId);
				titles.set(entry.id, [...(titles.get(entry.id) ?? []), s.mealTitle ?? '']);
			}
		} else if (s.member && !entry.addedBy.includes(s.member)) {
			entry.addedBy.push(s.member);
		}
	}
	for (const e of entries) e.meals = countTitles(titles.get(e.id) ?? []);

	const weekly = listRows.find((l) => l.kind === 'weekly');
	const categoryList = listCategories(db);
	return {
		version: currentVersion(db),
		lists: listRows,
		trips: openTrips,
		shops: listShops(db),
		entries,
		catalog: getCatalog(db, now),
		recipes: listRecipes(db, now),
		regulars: getRegulars(db, listRows, entries, now),
		pendingCheck: weekly ? pendingCheckSummary(db, weekly.id) : null,
		categories: categoryList,
		missingCategories: getMissingCategories(
			db,
			listRows,
			entries,
			cats,
			categoryList.map((c) => c.id)
		),
		removed: getRemoved(db, entries, now)
	};
}

/**
 * Entries taken off a list in the last day that can still be put back: not restored yet, the
 * product not on that list again, and not bought (that one's done). Removals by an undo of an
 * add carry no mutation id and don't show.
 */
export function getRemoved(db: Db, entries: EntryView[], now = new Date()): RemovedView[] {
	const since = new Date(now.getTime() - REMOVED_HOURS * 3_600_000).toISOString();
	const target = sql`json_extract(${events.payload}, '$.mutationId')`;
	const rows = db
		.select({
			target: sql<string>`${target}`,
			listId: events.listId,
			itemId: events.itemId,
			name: items.name,
			payload: events.payload,
			at: events.at
		})
		.from(events)
		.innerJoin(items, eq(items.id, events.itemId))
		.where(
			and(
				eq(events.type, 'entry_removed'),
				gte(events.at, since),
				isNull(items.archivedAt),
				sql`${target} is not null`,
				sql`coalesce(json_extract(${events.payload}, '$.status'), 'open') != 'bought'`,
				sql`not exists (select 1 from events r where r.type = 'entry_restored' and json_extract(r.payload, '$.undo') = ${target})`
			)
		)
		.orderBy(sql`${events.at} desc`, sql`${events.id} desc`)
		.all();

	const onList = new Set(
		entries.filter((e) => e.status !== 'bought').map((e) => `${e.listId}:${e.itemId}`)
	);
	const result: RemovedView[] = [];
	for (const r of rows) {
		const key = `${r.listId}:${r.itemId}`;
		if (!r.listId || !r.itemId || onList.has(key)) continue;
		onList.add(key); // the newest removal of a product only
		const qty = r.payload?.qty;
		result.push({
			target: r.target,
			listId: r.listId,
			itemId: r.itemId,
			name: r.name,
			qty: isQty(qty) ? qty : [],
			at: r.at
		});
		if (result.length === REMOVED_MAX) break;
	}
	return result;
}

/** Per list: categories usually bought there that nothing on the list is in now. */
function getMissingCategories(
	db: Db,
	listRows: ListSummary[],
	entries: EntryView[],
	cats: Map<number, ItemCategory>,
	order: number[]
): ListView['missingCategories'] {
	const result: ListView['missingCategories'] = {};
	for (const list of listRows) {
		const recent = db
			.select({ id: trips.id })
			.from(trips)
			.where(and(eq(trips.listId, list.id), isNotNull(trips.endedAt)))
			.orderBy(sql`${trips.endedAt} desc`)
			// top-up trips are skipped: look a bit further back
			.limit(MISSING_TRIPS * 2)
			.all();
		if (!recent.length) {
			result[list.id] = [];
			continue;
		}
		const ticks = db
			.select({ tripId: events.tripId, itemId: events.itemId })
			.from(events)
			.where(
				and(
					eq(events.type, 'entry_ticked'),
					inArray(
						events.tripId,
						recent.map((r) => r.id)
					)
				)
			)
			.all();
		const perTrip = recent.map((r) =>
			ticks
				.filter((t) => t.tripId === r.id && t.itemId)
				.map((t) => cats.get(t.itemId!)?.categoryId ?? null)
		);
		const onList = new Set(
			entries
				.filter((e) => e.listId === list.id && e.status !== 'bought' && e.categoryId !== null)
				.map((e) => e.categoryId!)
		);
		result[list.id] = missingCategories(perTrip, onList, order);
	}
	return result;
}

export function getCatalog(db: Db, now = new Date()): CatalogItem[] {
	const since = new Date(now.getTime() - FREQ_WINDOW_DAYS * 86_400_000).toISOString();

	const rows = db
		.select({ id: items.id, name: items.name })
		.from(items)
		.where(isNull(items.archivedAt))
		.orderBy(asc(items.name))
		.all();

	const aliasRows = db
		.select({ itemId: itemAliases.itemId, alias: itemAliases.alias })
		.from(itemAliases)
		.all();

	const stats = db
		.select({
			itemId: events.itemId,
			freq: sql<number>`sum(case when ${events.at} >= ${since} then 1 else 0 end)`,
			lastAddedAt: sql<string>`max(${events.at})`
		})
		.from(events)
		.where(and(eq(events.type, 'entry_added'), gte(events.itemId, 1)))
		.groupBy(events.itemId)
		.all();

	const catalog: CatalogItem[] = rows.map((r) => ({
		...r,
		aliases: [],
		freq: 0,
		lastAddedAt: null,
		usualQty: null
	}));
	const byId = new Map(catalog.map((c) => [c.id, c]));
	for (const a of aliasRows) byId.get(a.itemId)?.aliases.push(a.alias);
	for (const s of stats) {
		const c = s.itemId ? byId.get(s.itemId) : undefined;
		if (c) {
			c.freq = s.freq;
			c.lastAddedAt = s.lastAddedAt;
		}
	}

	// usual amount from purchases (ticks), oldest first
	const purchases = new Map<number, Qty[]>();
	for (const t of db
		.select({
			itemId: events.itemId,
			qty: sql<string | null>`json_extract(${events.payload}, '$.qty')`
		})
		.from(events)
		.where(eq(events.type, 'entry_ticked'))
		.orderBy(events.id)
		.all()) {
		if (!t.itemId || !t.qty) continue;
		let qty: unknown;
		try {
			qty = JSON.parse(t.qty);
		} catch {
			continue;
		}
		if (!isQty(qty)) continue;
		purchases.set(t.itemId, [...(purchases.get(t.itemId) ?? []), qty]);
	}
	for (const [itemId, list] of purchases) {
		const c = byId.get(itemId);
		if (c) c.usualQty = usualQty(list);
	}
	return catalog;
}

/** Latest event id: every state change writes an event, so this versions the whole view. */
export function currentVersion(db: Db): number {
	return db.get<{ v: number | null }>(sql`select max(id) as v from events`)?.v ?? 0;
}

/** Regular products (bought in most recent weeks on that list) that aren't on it now. */
export function getRegulars(
	db: Db,
	listRows: ListSummary[],
	open: EntryView[],
	now = new Date()
): ListView['regulars'] {
	const since = new Date(now.getTime() - REGULAR_WEEKS * 7 * 86_400_000).toISOString();
	const ticks = db
		.select({ listId: events.listId, itemId: events.itemId, at: events.at, name: items.name })
		.from(events)
		.innerJoin(items, eq(items.id, events.itemId))
		.where(and(eq(events.type, 'entry_ticked'), gte(events.at, since), isNull(items.archivedAt)))
		.all();

	const result: ListView['regulars'] = {};
	for (const list of listRows) {
		const onList = new Set(open.filter((e) => e.listId === list.id).map((e) => e.itemId));
		const perItem = new Map<number, { name: string; dates: Date[] }>();
		for (const t of ticks) {
			if (t.listId !== list.id || !t.itemId || onList.has(t.itemId)) continue;
			const entry = perItem.get(t.itemId) ?? { name: t.name, dates: [] };
			entry.dates.push(new Date(t.at));
			perItem.set(t.itemId, entry);
		}
		result[list.id] = [...perItem]
			.map(([id, v]) => ({ id, name: v.name, score: regularScore(v.dates, now) }))
			.filter((r) => r.score >= REGULAR_THRESHOLD)
			.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'nl'))
			.slice(0, REGULAR_MAX_CHIPS)
			.map(({ id, name }) => ({ id, name }));
	}
	return result;
}

/**
 * Walking-order position per entry in its list's shop. Products that shop hasn't placed borrow
 * a position from the other shops this list was shopped in (most trips first), mapped onto its
 * own order, so a new shop's first trip isn't all "Nog geen plek". What no shop placed gets an
 * estimate and stays unplaced.
 */
function entryOrders(
	db: Db,
	entries: { id: number; listId: number; itemId: number; name: string }[],
	listRows: { id: number; shopId: number | null }[]
): Map<number, EntryOrder> {
	const stats = db
		.select({
			itemId: itemStats.itemId,
			shopId: itemStats.shopId,
			pos: itemStats.orderPos,
			weight: itemStats.orderWeight,
			gap: itemStats.gapScore,
			name: items.name
		})
		.from(itemStats)
		.innerJoin(items, eq(items.id, itemStats.itemId))
		.where(sql`${itemStats.orderWeight} > 0`)
		.all();
	const byShop = new Map<number, typeof stats>();
	for (const s of stats) byShop.set(s.shopId, [...(byShop.get(s.shopId) ?? []), s]);
	const usedTrips = db
		.select({ listId: trips.listId, shopId: trips.shopId, n: sql<number>`count(*)` })
		.from(trips)
		.where(and(isNotNull(trips.endedAt), eq(trips.discarded, false)))
		.groupBy(trips.listId, trips.shopId)
		.all();

	type Order = { pos: number; gap: number; borrowed: boolean };
	const perList = new Map<number, Map<number, Order>>();
	const placedPerList = new Map<number, { name: string; pos: number }[]>();
	for (const list of listRows) {
		const own = new Map<number, Order>();
		const names: { name: string; pos: number }[] = [];
		if (list.shopId !== null) {
			for (const s of byShop.get(list.shopId) ?? []) {
				own.set(s.itemId, { pos: s.pos, gap: s.gap, borrowed: false });
				names.push(s);
			}
			const sources = usedTrips
				.filter((u) => u.listId === list.id && u.shopId !== null && u.shopId !== list.shopId)
				.sort((a, b) => b.n - a.n);
			for (const source of sources) {
				const from = byShop.get(source.shopId!) ?? [];
				const borrowed = borrowPositions(
					new Map([...own].map(([id, o]) => [id, o.pos])),
					new Map(from.map((s) => [s.itemId, s.pos]))
				);
				for (const [itemId, pos] of borrowed) {
					own.set(itemId, { pos, gap: 0, borrowed: true });
					names.push({ name: from.find((s) => s.itemId === itemId)!.name, pos });
				}
			}
		}
		perList.set(list.id, own);
		placedPerList.set(list.id, names);
	}

	const result = new Map<number, EntryOrder>();
	for (const e of entries) {
		const o = perList.get(e.listId)?.get(e.itemId);
		result.set(
			e.id,
			o
				? { pos: o.pos, placed: true, gapBefore: !o.borrowed && o.gap >= GAP_THRESHOLD }
				: {
						pos: estimatePosition(e.name, placedPerList.get(e.listId) ?? []),
						placed: false,
						gapBefore: false
					}
		);
	}
	return result;
}

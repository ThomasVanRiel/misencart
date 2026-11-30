import { and, asc, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import type { CatalogItem, EntryView, ListSummary, ListView } from '../../types';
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
import { estimatePosition } from '../learning/order';
import { closeStaleTrips } from './trips';
import { activeExpiries, datedBefore } from '../week/expiry';
import type { EntryOrder } from '../../ordering';
import { countTitles, pendingCheckSummary } from '../recipes/check';
import { listRecipes } from '../recipes/recipes';

/** Frequency window for search ranking. */
export const FREQ_WINDOW_DAYS = 56;

export function getListView(db: Db, now = new Date()): ListView {
	// Trips nobody ticked in for an hour end by themselves (lazily, on read).
	db.transaction((tx) => closeStaleTrips(tx, { memberId: null }, now));
	const openTrips = db
		.select({ id: trips.id, listId: trips.listId, startedAt: trips.startedAt })
		.from(trips)
		.where(isNull(trips.endedAt))
		.all();

	const listRows = db
		.select({
			id: lists.id,
			kind: lists.kind,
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

	const orders = entryOrders(db, entryRows);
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
		addedBy: [],
		meals: [],
		mealIds: []
	}));
	const byId = new Map(entries.map((e) => [e.id, e]));
	const titles = new Map<number, string[]>();
	for (const s of sources) {
		const entry = byId.get(s.entryId)!;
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
	return {
		version: currentVersion(db),
		lists: listRows,
		trips: openTrips,
		entries,
		catalog: getCatalog(db, now),
		recipes: listRecipes(db, now),
		regulars: getRegulars(db, listRows, entries, now),
		pendingCheck: weekly ? pendingCheckSummary(db, weekly.id) : null
	};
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

/** Learned walking-order position per entry, or an estimate for items never ticked on a trip. */
function entryOrders(
	db: Db,
	entries: { id: number; listId: number; itemId: number; name: string }[]
): Map<number, EntryOrder> {
	const stats = db
		.select({
			itemId: itemStats.itemId,
			listId: itemStats.listId,
			pos: itemStats.orderPos,
			weight: itemStats.orderWeight,
			gap: itemStats.gapScore,
			name: items.name
		})
		.from(itemStats)
		.innerJoin(items, eq(items.id, itemStats.itemId))
		.all();
	const key = (listId: number, itemId: number) => `${listId}:${itemId}`;
	const byKey = new Map(stats.map((s) => [key(s.listId, s.itemId), s]));
	const placedByList = new Map<number, { name: string; pos: number }[]>();
	for (const s of stats) {
		if (s.weight > 0) placedByList.set(s.listId, [...(placedByList.get(s.listId) ?? []), s]);
	}

	const result = new Map<number, EntryOrder>();
	for (const e of entries) {
		const s = byKey.get(key(e.listId, e.itemId));
		result.set(
			e.id,
			s && s.weight > 0
				? { pos: s.pos, placed: true, gapBefore: s.gap >= GAP_THRESHOLD }
				: {
						pos: estimatePosition(e.name, placedByList.get(e.listId) ?? []),
						placed: false,
						gapBefore: false
					}
		);
	}
	return result;
}

import { and, asc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import type { CatalogItem, EntryView, ListSummary, ListView } from '../../types';
import type { Db } from '../db/client';
import {
	entrySources,
	events,
	itemAliases,
	items,
	listEntries,
	lists,
	meals,
	members
} from '../db/schema';
import { REGULAR_MAX_CHIPS, REGULAR_THRESHOLD, REGULAR_WEEKS } from '../learning/config';
import { regularScore } from '../learning/regulars';
import { countTitles, pendingCheckSummary } from '../recipes/check';
import { listRecipes } from '../recipes/recipes';

/** Frequency window for search ranking. */
export const FREQ_WINDOW_DAYS = 56;

export function getListView(db: Db, now = new Date()): ListView {
	const listRows = db
		.select({
			id: lists.id,
			kind: lists.kind,
			// Qualified explicitly: drizzle omits table names in single-table selects.
			openCount: sql<number>`(select count(*) from list_entries e where e.list_id = "lists"."id" and e.status = 'open')`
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
			createdAt: listEntries.createdAt
		})
		.from(listEntries)
		.innerJoin(items, eq(items.id, listEntries.itemId))
		.where(eq(listEntries.status, 'open'))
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

	const entries: EntryView[] = entryRows.map((e) => ({
		...e,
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
		lastAddedAt: null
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

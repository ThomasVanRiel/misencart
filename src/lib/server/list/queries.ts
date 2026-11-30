import { and, asc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import type { Qty } from '../../quantity';
import type { Db } from '../db/client';
import {
	entrySources,
	events,
	itemAliases,
	items,
	listEntries,
	lists,
	members,
	type ListKind
} from '../db/schema';

export interface ListSummary {
	id: number;
	kind: ListKind;
	openCount: number;
}

export interface EntryView {
	id: number;
	listId: number;
	itemId: number;
	name: string;
	qty: Qty;
	createdAt: string;
	/** member names, oldest first, deduplicated */
	addedBy: string[];
	/** meal ids this entry is for (M5) */
	mealIds: number[];
}

export interface CatalogItem {
	id: number;
	name: string;
	aliases: string[];
	freq: number;
	lastAddedAt: string | null;
}

export interface ListView {
	lists: ListSummary[];
	entries: EntryView[];
	catalog: CatalogItem[];
}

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
					mealId: entrySources.mealId
				})
				.from(entrySources)
				.leftJoin(members, eq(members.id, entrySources.memberId))
				.where(
					inArray(
						entrySources.entryId,
						entryRows.map((e) => e.id)
					)
				)
				.orderBy(asc(entrySources.addedAt), asc(entrySources.id))
				.all()
		: [];

	const entries: EntryView[] = entryRows.map((e) => ({ ...e, addedBy: [], mealIds: [] }));
	const byId = new Map(entries.map((e) => [e.id, e]));
	for (const s of sources) {
		const entry = byId.get(s.entryId)!;
		if (s.member && !entry.addedBy.includes(s.member)) entry.addedBy.push(s.member);
		if (s.mealId && !entry.mealIds.includes(s.mealId)) entry.mealIds.push(s.mealId);
	}

	return { lists: listRows, entries, catalog: getCatalog(db, now) };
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

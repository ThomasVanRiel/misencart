import { and, eq, isNull, sql } from 'drizzle-orm';
import type { AddMutation, AddResult, Mutation, MutationResult } from '../../mutations';
import { displayName, normalizeName } from '../../normalize';
import { mergeQty, type Qty } from '../../quantity';
import type { Db } from '../db/client';
import {
	appliedMutations,
	entrySources,
	events,
	itemAliases,
	items,
	listEntries,
	lists,
	type EventType
} from '../db/schema';
import { learnAliases, type SearchPick } from '../learning/aliases';
import { applyCheck, planMeal } from '../recipes/check';

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export class MutationError extends Error {
	constructor(
		public status: 400 | 404 | 409,
		message: string
	) {
		super(message);
	}
}

export interface Actor {
	memberId: number | null;
}

const now = () => new Date().toISOString();

export function logEvent(
	tx: Tx,
	actor: Actor,
	type: EventType,
	fields: {
		listId?: number;
		itemId?: number;
		entryId?: number;
		mealId?: number;
		payload?: Record<string, unknown>;
	}
) {
	tx.insert(events)
		.values({ type, memberId: actor.memberId, ...fields })
		.run();
}

function getEntry(tx: Tx, entryId: number) {
	const entry = tx.select().from(listEntries).where(eq(listEntries.id, entryId)).get();
	if (!entry) throw new MutationError(404, 'entry not found');
	return entry;
}

/** Find an active product by exact name or alias, or create it. */
export function resolveItem(
	tx: Tx,
	actor: Actor,
	item: AddMutation['item']
): { id: number; created: boolean } {
	if ('id' in item) {
		const found = tx
			.select({ id: items.id })
			.from(items)
			.where(and(eq(items.id, item.id), isNull(items.archivedAt)))
			.get();
		if (!found) throw new MutationError(404, 'item not found');
		return { id: found.id, created: false };
	}

	const normalized = normalizeName(item.name);
	const byName = tx
		.select({ id: items.id })
		.from(items)
		.where(and(eq(items.normalizedName, normalized), isNull(items.archivedAt)))
		.get();
	if (byName) return { id: byName.id, created: false };

	const byAlias = tx
		.select({ id: items.id })
		.from(itemAliases)
		.innerJoin(items, eq(items.id, itemAliases.itemId))
		.where(and(eq(itemAliases.normalizedAlias, normalized), isNull(items.archivedAt)))
		.get();
	if (byAlias) return { id: byAlias.id, created: false };

	const name = displayName(item.name);
	const { id } = tx
		.insert(items)
		.values({ name, normalizedName: normalized })
		.returning({ id: items.id })
		.get();
	logEvent(tx, actor, 'item_created', { itemId: id, payload: { name } });
	return { id, created: true };
}

/** Record a search pick and turn repeated picks into aliases. */
function recordSearchPick(
	tx: Tx,
	actor: Actor,
	itemId: number,
	search: NonNullable<AddMutation['search']>
) {
	const query = normalizeName(search.query);
	if (!query) return;
	logEvent(tx, actor, 'search_pick', { itemId, payload: { query, itemId, kind: search.kind } });

	const picks = tx
		.select({ payload: events.payload })
		.from(events)
		.where(
			and(
				eq(events.type, 'search_pick'),
				sql`json_extract(${events.payload}, '$.query') = ${query}`
			)
		)
		.all()
		.map((r) => r.payload as unknown as SearchPick);

	const known = tx
		.select({ id: items.id, normalizedName: items.normalizedName })
		.from(items)
		.where(isNull(items.archivedAt))
		.all()
		.map((i) => ({ ...i, normalizedAliases: [] as string[] }));
	const aliasRows = tx
		.select({ itemId: itemAliases.itemId, alias: itemAliases.normalizedAlias })
		.from(itemAliases)
		.all();
	const byId = new Map(known.map((k) => [k.id, k]));
	for (const a of aliasRows) byId.get(a.itemId)?.normalizedAliases.push(a.alias);

	for (const learned of learnAliases(picks, known)) {
		tx.insert(itemAliases)
			.values({
				itemId: learned.itemId,
				alias: learned.alias,
				normalizedAlias: learned.alias,
				source: 'search'
			})
			.onConflictDoNothing()
			.run();
	}
}

/**
 * Put a product on a list: merge into the open entry or create one, record who/what added it
 * (one source per meal, or one for the member) and log `entry_added`.
 */
export function addToList(
	tx: Tx,
	actor: Actor,
	input: {
		listId: number;
		itemId: number;
		qty: Qty;
		mealIds?: number[];
		itemCreated?: boolean;
		mutationId?: string;
	}
): { entryId: number; created: boolean } {
	const open = tx
		.select()
		.from(listEntries)
		.where(
			and(
				eq(listEntries.listId, input.listId),
				eq(listEntries.itemId, input.itemId),
				eq(listEntries.status, 'open')
			)
		)
		.get();

	let entryId: number;
	let prevQty: Qty | null = null;
	if (open) {
		entryId = open.id;
		prevQty = open.qty;
		tx.update(listEntries)
			.set({ qty: mergeQty(open.qty, input.qty), updatedAt: now() })
			.where(eq(listEntries.id, open.id))
			.run();
	} else {
		entryId = tx
			.insert(listEntries)
			.values({ listId: input.listId, itemId: input.itemId, qty: input.qty })
			.returning({ id: listEntries.id })
			.get().id;
	}

	const mealIds = input.mealIds?.length ? input.mealIds : [null];
	const sourceIds = mealIds.map(
		(mealId) =>
			tx
				.insert(entrySources)
				.values({ entryId, memberId: actor.memberId, mealId })
				.returning({ id: entrySources.id })
				.get().id
	);

	logEvent(tx, actor, 'entry_added', {
		listId: input.listId,
		itemId: input.itemId,
		entryId,
		payload: {
			mutationId: input.mutationId,
			qty: input.qty,
			prevQty,
			created: !open,
			itemCreated: input.itemCreated ?? false,
			sourceId: sourceIds[0],
			mealIds: input.mealIds
		}
	});

	return { entryId, created: !open };
}

function add(tx: Tx, actor: Actor, m: AddMutation): AddResult {
	const list = tx.select({ id: lists.id }).from(lists).where(eq(lists.id, m.listId)).get();
	if (!list) throw new MutationError(404, 'list not found');

	const item = resolveItem(tx, actor, m.item);
	const { entryId, created } = addToList(tx, actor, {
		listId: m.listId,
		itemId: item.id,
		qty: m.qty,
		itemCreated: item.created,
		mutationId: m.id
	});

	if (m.search && 'id' in m.item) recordSearchPick(tx, actor, item.id, m.search);

	return { entryId, itemId: item.id, created, itemCreated: item.created };
}

function undoAdd(tx: Tx, actor: Actor, target: string) {
	const ev = tx
		.select()
		.from(events)
		.where(
			and(
				eq(events.type, 'entry_added'),
				sql`json_extract(${events.payload}, '$.mutationId') = ${target}`
			)
		)
		.get();
	if (!ev?.entryId || !ev.payload) throw new MutationError(404, 'nothing to undo');
	const p = ev.payload as {
		prevQty: Qty | null;
		created: boolean;
		itemCreated: boolean;
		sourceId: number;
		qty: Qty;
	};

	const entry = tx.select().from(listEntries).where(eq(listEntries.id, ev.entryId)).get();
	// Already ticked or removed by someone else: nothing left to undo.
	if (!entry || entry.status !== 'open') return;

	if (p.created) {
		tx.delete(listEntries).where(eq(listEntries.id, entry.id)).run();
		logEvent(tx, actor, 'entry_removed', {
			listId: entry.listId,
			itemId: entry.itemId,
			entryId: entry.id,
			payload: { qty: entry.qty, undo: target }
		});
	} else {
		const restored = p.prevQty ?? [];
		tx.update(listEntries)
			.set({ qty: restored, updatedAt: now() })
			.where(eq(listEntries.id, entry.id))
			.run();
		tx.delete(entrySources).where(eq(entrySources.id, p.sourceId)).run();
		logEvent(tx, actor, 'entry_qty_changed', {
			listId: entry.listId,
			itemId: entry.itemId,
			entryId: entry.id,
			payload: { from: entry.qty, to: restored, undo: target }
		});
	}

	if (p.itemCreated) {
		const stillUsed = tx
			.select({ id: listEntries.id })
			.from(listEntries)
			.where(eq(listEntries.itemId, entry.itemId))
			.get();
		if (!stillUsed) {
			tx.update(items).set({ archivedAt: now() }).where(eq(items.id, entry.itemId)).run();
		}
	}
}

function setQty(tx: Tx, actor: Actor, entryId: number, qty: Qty) {
	const entry = getEntry(tx, entryId);
	tx.update(listEntries).set({ qty, updatedAt: now() }).where(eq(listEntries.id, entryId)).run();
	logEvent(tx, actor, 'entry_qty_changed', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId,
		payload: { from: entry.qty, to: qty }
	});
}

function remove(tx: Tx, actor: Actor, entryId: number) {
	const entry = tx.select().from(listEntries).where(eq(listEntries.id, entryId)).get();
	if (!entry) return; // already gone: removing is idempotent
	tx.delete(listEntries).where(eq(listEntries.id, entryId)).run();
	logEvent(tx, actor, 'entry_removed', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId,
		payload: { qty: entry.qty, status: entry.status }
	});
}

function tick(tx: Tx, actor: Actor, entryId: number) {
	const entry = getEntry(tx, entryId);
	if (entry.status === 'bought') return;
	tx.update(listEntries)
		.set({ status: 'bought', notBoughtReason: null, notBoughtAt: null, updatedAt: now() })
		.where(eq(listEntries.id, entryId))
		.run();
	logEvent(tx, actor, 'entry_ticked', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId,
		payload: { qty: entry.qty }
	});
}

function untick(tx: Tx, actor: Actor, entryId: number) {
	const entry = getEntry(tx, entryId);
	if (entry.status === 'open') return;
	const other = tx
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
	if (other) {
		// Someone re-added it meanwhile: fold this entry back into the open one.
		tx.update(listEntries)
			.set({ qty: mergeQty(other.qty, entry.qty), updatedAt: now() })
			.where(eq(listEntries.id, other.id))
			.run();
		tx.update(entrySources)
			.set({ entryId: other.id })
			.where(eq(entrySources.entryId, entry.id))
			.run();
		tx.delete(listEntries).where(eq(listEntries.id, entry.id)).run();
	} else {
		tx.update(listEntries)
			.set({ status: 'open', updatedAt: now() })
			.where(eq(listEntries.id, entryId))
			.run();
	}
	logEvent(tx, actor, 'entry_unticked', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId: other?.id ?? entryId,
		payload: { mergedFrom: other ? entry.id : undefined }
	});
}

/**
 * Apply one mutation atomically: state change, events and the idempotency record in one
 * transaction. A replay of an already-applied id returns the stored result without changes.
 */
export function applyMutation(db: Db, actor: Actor, m: Mutation): MutationResult {
	return db.transaction((tx) => {
		const seen = tx.select().from(appliedMutations).where(eq(appliedMutations.id, m.id)).get();
		if (seen) return seen.result as MutationResult;

		let result: MutationResult = { ok: true };
		switch (m.type) {
			case 'add':
				result = add(tx, actor, m);
				break;
			case 'undo_add':
				undoAdd(tx, actor, m.target);
				break;
			case 'set_qty':
				setQty(tx, actor, m.entryId, m.qty);
				break;
			case 'remove':
				remove(tx, actor, m.entryId);
				break;
			case 'tick':
				tick(tx, actor, m.entryId);
				break;
			case 'untick':
				untick(tx, actor, m.entryId);
				break;
			case 'plan_meal':
				result = { mealId: planMeal(tx, actor, m.recipeId) };
				break;
			case 'check': {
				const list = tx.select({ id: lists.id }).from(lists).where(eq(lists.id, m.listId)).get();
				if (!list) throw new MutationError(404, 'list not found');
				result = applyCheck(tx, actor, {
					listId: m.listId,
					mealIds: m.mealIds,
					decisions: new Map(m.decisions.map((d) => [d.itemId, d.decision]))
				});
				break;
			}
		}
		tx.insert(appliedMutations).values({ id: m.id, result }).run();
		return result;
	});
}

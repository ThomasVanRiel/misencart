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
	trips,
	type EventType,
	type ListEntry,
	type NotBoughtReason
} from '../db/schema';
import { learnAliases, type SearchPick } from '../learning/aliases';
import { applyCheck } from '../recipes/check';
import { setRecipeIcon, setRecipeNote, setRecipeStars } from '../recipes/recipes';
import {
	addAlias,
	archiveItem,
	mergeItems,
	nudgeOrder,
	removeAlias,
	renameItem
} from '../products/products';
import { setExpiry } from '../week/expiry';
import {
	createCategory,
	removeCategory,
	renameCategory,
	setCategoryHue,
	setItemCategory
} from '../categories/categories';
import {
	addMeal,
	linkMealRecipe,
	markMeal,
	moveMeal,
	removeMeal,
	setDayNote,
	setFamilyNote
} from '../week/week';
import { endTrip, startTrip, touchTrip } from './trips';
import { createShop, renameShop, setListShop, setTripShop } from '../shops/shops';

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
	/** set when acting through an API token (MCP): stored in event payloads as `tokenId` */
	tokenId?: number;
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
		tripId?: number | null;
		/** when it happened (client time for queued shop actions); default now */
		at?: string;
		payload?: Record<string, unknown>;
	}
) {
	const payload = actor.tokenId ? { ...fields.payload, tokenId: actor.tokenId } : fields.payload;
	tx.insert(events)
		.values({ type, memberId: actor.memberId, ...fields, payload })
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

type RemovedEntry = Pick<
	ListEntry,
	'qty' | 'status' | 'notBoughtReason' | 'notBoughtAt' | 'createdAt'
> & {
	sources: { memberId: number | null; mealId: number | null; addedAt: string }[];
};

function remove(tx: Tx, actor: Actor, entryId: number, mutationId?: string) {
	const entry = tx.select().from(listEntries).where(eq(listEntries.id, entryId)).get();
	if (!entry) return; // already gone: removing is idempotent
	const sources = tx
		.select({
			memberId: entrySources.memberId,
			mealId: entrySources.mealId,
			addedAt: entrySources.addedAt
		})
		.from(entrySources)
		.where(eq(entrySources.entryId, entryId))
		.orderBy(entrySources.id)
		.all();
	tx.delete(listEntries).where(eq(listEntries.id, entryId)).run();
	const removed: RemovedEntry = {
		qty: entry.qty,
		status: entry.status,
		notBoughtReason: entry.notBoughtReason,
		notBoughtAt: entry.notBoughtAt,
		createdAt: entry.createdAt,
		sources
	};
	logEvent(tx, actor, 'entry_removed', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId,
		payload: { mutationId, ...removed }
	});
}

/**
 * Put a removed entry back as it was, with the members and meals that added it (not the one
 * undoing). If the product was put on the list again meanwhile, fold it into that entry.
 */
function undoRemove(tx: Tx, actor: Actor, target: string): { entryId: number } {
	const ev = tx
		.select()
		.from(events)
		.where(
			and(
				eq(events.type, 'entry_removed'),
				sql`json_extract(${events.payload}, '$.mutationId') = ${target}`
			)
		)
		.get();
	if (!ev?.entryId || !ev.listId || !ev.itemId || !ev.payload) {
		throw new MutationError(404, 'nothing to undo');
	}
	const p = ev.payload as unknown as RemovedEntry;
	// Put back already (the toast and "Recent verwijderd" both offer it): once is enough.
	const restored = tx
		.select({ entryId: events.entryId })
		.from(events)
		.where(
			and(
				eq(events.type, 'entry_restored'),
				sql`json_extract(${events.payload}, '$.undo') = ${target}`
			)
		)
		.get();
	if (restored?.entryId) return { entryId: restored.entryId };
	const listId = ev.listId;
	const itemId = ev.itemId;

	const other =
		p.status === 'open'
			? tx
					.select()
					.from(listEntries)
					.where(
						and(
							eq(listEntries.listId, listId),
							eq(listEntries.itemId, itemId),
							eq(listEntries.status, 'open')
						)
					)
					.get()
			: undefined;

	let entryId: number;
	if (other) {
		entryId = other.id;
		tx.update(listEntries)
			.set({ qty: mergeQty(other.qty, p.qty), updatedAt: now() })
			.where(eq(listEntries.id, other.id))
			.run();
	} else {
		// Keep the old id when it's free, so anything still pointing at it keeps working.
		const taken = tx
			.select({ id: listEntries.id })
			.from(listEntries)
			.where(eq(listEntries.id, ev.entryId))
			.get();
		entryId = tx
			.insert(listEntries)
			.values({
				...(taken ? {} : { id: ev.entryId }),
				listId,
				itemId,
				qty: p.qty,
				status: p.status,
				notBoughtReason: p.notBoughtReason,
				notBoughtAt: p.notBoughtAt,
				createdAt: p.createdAt
			})
			.returning({ id: listEntries.id })
			.get().id;
	}
	if (p.sources.length) {
		tx.insert(entrySources)
			.values(p.sources.map((s) => ({ ...s, entryId })))
			.run();
	}
	logEvent(tx, actor, 'entry_restored', {
		listId,
		itemId,
		entryId,
		payload: { undo: target, removedEntryId: ev.entryId, mergedInto: other ? other.id : undefined }
	});
	return { entryId };
}

/**
 * Accept a client timestamp for queued actions (ticks made without signal must keep their real
 * time, or a replayed burst would look batch-ticked), within sane bounds.
 */
export function clientTime(at: string | undefined, nowMs = Date.now()): string {
	const t = at ? Date.parse(at) : NaN;
	if (Number.isNaN(t) || t > nowMs + 5 * 60_000 || t < nowMs - 24 * 60 * 60_000) {
		return new Date(nowMs).toISOString();
	}
	return new Date(t).toISOString();
}

/** The open trip on this entry's list, if the client says it's shopping in it. */
function activeTrip(tx: Tx, listId: number, tripId: number | undefined): number | null {
	if (!tripId) return null;
	const trip = tx.select().from(trips).where(eq(trips.id, tripId)).get();
	return trip && trip.listId === listId && !trip.endedAt ? trip.id : null;
}

/** Fold `from` into the open entry `into` (same product), moving its sources. */
export function mergeInto(tx: Tx, from: ListEntry, into: ListEntry) {
	tx.update(listEntries)
		.set({ qty: mergeQty(into.qty, from.qty), updatedAt: now() })
		.where(eq(listEntries.id, into.id))
		.run();
	tx.update(entrySources).set({ entryId: into.id }).where(eq(entrySources.entryId, from.id)).run();
	tx.delete(listEntries).where(eq(listEntries.id, from.id)).run();
}

function tick(tx: Tx, actor: Actor, m: { entryId: number; tripId?: number; at?: string }) {
	const entry = getEntry(tx, m.entryId);
	if (entry.status === 'bought') return;
	const at = clientTime(m.at);
	const tripId = activeTrip(tx, entry.listId, m.tripId);
	tx.update(listEntries)
		.set({ status: 'bought', notBoughtReason: null, notBoughtAt: null, updatedAt: now() })
		.where(eq(listEntries.id, m.entryId))
		.run();
	if (tripId) touchTrip(tx, tripId, at);
	logEvent(tx, actor, 'entry_ticked', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId: m.entryId,
		tripId,
		at,
		payload: { qty: entry.qty }
	});
}

/** Back to open: undo a tick or a "niet gekocht". */
function untick(tx: Tx, actor: Actor, m: { entryId: number; tripId?: number; at?: string }) {
	const entry = getEntry(tx, m.entryId);
	if (entry.status === 'open') return;
	const at = clientTime(m.at);
	const tripId = activeTrip(tx, entry.listId, m.tripId);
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
		mergeInto(tx, entry, other);
	} else {
		tx.update(listEntries)
			.set({ status: 'open', notBoughtReason: null, notBoughtAt: null, updatedAt: now() })
			.where(eq(listEntries.id, m.entryId))
			.run();
	}
	if (tripId) touchTrip(tx, tripId, at);
	logEvent(tx, actor, 'entry_unticked', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId: other?.id ?? m.entryId,
		tripId,
		at,
		payload: { mergedFrom: other ? entry.id : undefined, from: entry.status }
	});
}

/** "Niet gekocht": stays on the list; the reason is optional and can be changed. */
function notBought(
	tx: Tx,
	actor: Actor,
	m: { entryId: number; reason: NotBoughtReason | null; tripId?: number; at?: string }
) {
	const entry = getEntry(tx, m.entryId);
	const at = clientTime(m.at);
	const tripId = activeTrip(tx, entry.listId, m.tripId);
	tx.update(listEntries)
		.set({ status: 'not_bought', notBoughtReason: m.reason, notBoughtAt: at, updatedAt: now() })
		.where(eq(listEntries.id, m.entryId))
		.run();
	if (tripId) touchTrip(tx, tripId, at);
	logEvent(tx, actor, 'entry_not_bought', {
		listId: entry.listId,
		itemId: entry.itemId,
		entryId: m.entryId,
		tripId,
		at,
		payload: { reason: m.reason, from: entry.status }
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
				remove(tx, actor, m.entryId, m.id);
				break;
			case 'undo_remove':
				result = undoRemove(tx, actor, m.target);
				break;
			case 'tick':
				tick(tx, actor, m);
				break;
			case 'untick':
				untick(tx, actor, m);
				break;
			case 'not_bought':
				notBought(tx, actor, m);
				break;
			case 'start_trip': {
				const list = tx.select({ id: lists.id }).from(lists).where(eq(lists.id, m.listId)).get();
				if (!list) throw new MutationError(404, 'list not found');
				result = { tripId: startTrip(tx, actor, m.listId) };
				break;
			}
			case 'end_trip':
				result = endTrip(tx, actor, m.tripId);
				break;
			case 'create_shop':
				result = { shopId: createShop(tx, actor, m) };
				break;
			case 'rename_shop':
				renameShop(tx, actor, m.shopId, m.name);
				break;
			case 'set_shop':
				setListShop(tx, actor, m.listId, m.shopId);
				break;
			case 'set_trip_shop':
				setTripShop(tx, actor, m.tripId, m.shopId);
				break;
			case 'plan_meal':
				result = {
					mealId: addMeal(tx, actor, { recipeId: m.recipeId, title: m.title, date: m.date ?? null })
				};
				break;
			case 'move_meal':
				moveMeal(tx, actor, m.mealId, m.date, m.position);
				break;
			case 'link_meal_recipe':
				linkMealRecipe(tx, actor, m.mealId, m.recipeId);
				break;
			case 'set_day_note':
				setDayNote(tx, actor, m.date, m.note);
				break;
			case 'set_family_note':
				setFamilyNote(tx, actor, m.note);
				break;
			case 'set_recipe_icon':
				setRecipeIcon(tx, actor, m.recipeId, m.icon);
				break;
			case 'set_recipe_note':
				setRecipeNote(tx, actor, m.recipeId, m.note);
				break;
			case 'set_recipe_stars':
				setRecipeStars(tx, actor, m.recipeId, m.stars);
				break;
			case 'mark_meal':
				markMeal(tx, actor, m.mealId, m.status);
				break;
			case 'remove_meal':
				removeMeal(tx, actor, m.mealId);
				break;
			case 'rename_item':
				renameItem(tx, actor, m.itemId, m.name);
				break;
			case 'add_alias':
				addAlias(tx, actor, m.itemId, m.alias);
				break;
			case 'remove_alias':
				removeAlias(tx, actor, m.aliasId);
				break;
			case 'merge_items':
				mergeItems(tx, actor, m.fromId, m.intoId);
				break;
			case 'archive_item':
				archiveItem(tx, actor, m.itemId);
				break;
			case 'nudge_order':
				nudgeOrder(tx, actor, m.itemId, m.listId, m.direction);
				break;
			case 'set_item_category':
				setItemCategory(tx, actor, m.itemId, m.categoryId, 'user');
				break;
			case 'create_category': {
				const categoryId = createCategory(tx, actor, m.name, m.hue);
				if (m.itemId) setItemCategory(tx, actor, m.itemId, categoryId, 'user');
				result = { categoryId };
				break;
			}
			case 'rename_category':
				renameCategory(tx, actor, m.categoryId, m.name);
				break;
			case 'set_category_hue':
				setCategoryHue(tx, actor, m.categoryId, m.hue);
				break;
			case 'remove_category':
				removeCategory(tx, actor, m.categoryId);
				break;
			case 'set_expiry': {
				const item = resolveItem(tx, actor, m.itemId ? { id: m.itemId } : { name: m.name! });
				setExpiry(tx, actor, { ...m, itemId: item.id });
				break;
			}
			case 'check': {
				const list = tx.select({ id: lists.id }).from(lists).where(eq(lists.id, m.listId)).get();
				if (!list) throw new MutationError(404, 'list not found');
				result = applyCheck(tx, actor, {
					listId: m.listId,
					mealIds: m.mealIds,
					decisions: new Map(m.decisions.map((d) => [d.itemId, d.decision])),
					share: new Set(m.share ?? [])
				});
				break;
			}
		}
		tx.insert(appliedMutations).values({ id: m.id, result }).run();
		return result;
	});
}

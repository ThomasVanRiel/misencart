/** "Producten opruimen": rename, aliases, merge duplicates, remove, nudge the walking order. */
import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { displayName, normalizeName } from '../../normalize';
import type { ProductInfo } from '../../types';
import type { Db } from '../db/client';
import {
	events,
	expiries,
	itemAliases,
	items,
	itemStats,
	listEntries,
	mealChecks,
	recipeIngredients
} from '../db/schema';
import { currentShopId } from '../shops/shops';
import { logEvent, mergeInto, MutationError, type Actor, type Tx } from '../list/mutations';
import { rebuildFlat } from '../recipes/recipes';
import { itemCategories } from '../categories/categories';

type Reader = Db | Tx;

export type ProductRow = ProductInfo;

export function listProducts(db: Reader): ProductRow[] {
	const rows = db
		.select({
			id: items.id,
			name: items.name,
			uses: sql<number>`(select count(*) from events e where e.item_id = "items"."id" and e.type = 'entry_added')`,
			onList: sql<number>`(select count(*) from list_entries le where le.item_id = "items"."id" and le.status in ('open', 'not_bought'))`,
			recipes: sql<number>`(select count(distinct ri.recipe_id) from recipe_ingredients ri join recipes r on r.id = ri.recipe_id where ri.item_id = "items"."id" and r.archived_at is null)`
		})
		.from(items)
		.where(isNull(items.archivedAt))
		.orderBy(items.name)
		.all();
	const aliases = db
		.select({
			id: itemAliases.id,
			itemId: itemAliases.itemId,
			alias: itemAliases.alias,
			source: itemAliases.source
		})
		.from(itemAliases)
		.all();
	const cats = itemCategories(db);
	return rows.map((r) => ({
		...r,
		categoryId: cats.get(r.id)?.categoryId ?? null,
		onList: r.onList > 0,
		aliases: aliases
			.filter((a) => a.itemId === r.id)
			.map(({ id, alias, source }) => ({ id, alias, source }))
	}));
}

function activeItem(tx: Tx, id: number) {
	const item = tx
		.select()
		.from(items)
		.where(and(eq(items.id, id), isNull(items.archivedAt)))
		.get();
	if (!item) throw new MutationError(404, 'item not found');
	return item;
}

/** Is this name (or alias) used by another active product? */
function nameTaken(tx: Tx, normalized: string, exceptItemId: number): boolean {
	return (
		!!tx
			.select({ id: items.id })
			.from(items)
			.where(
				and(
					eq(items.normalizedName, normalized),
					isNull(items.archivedAt),
					ne(items.id, exceptItemId)
				)
			)
			.get() ||
		!!tx
			.select({ id: itemAliases.id })
			.from(itemAliases)
			.innerJoin(items, eq(items.id, itemAliases.itemId))
			.where(
				and(
					eq(itemAliases.normalizedAlias, normalized),
					isNull(items.archivedAt),
					ne(itemAliases.itemId, exceptItemId)
				)
			)
			.get()
	);
}

function addAliasRow(tx: Tx, itemId: number, alias: string, source: 'user' | 'import' | 'search') {
	const normalized = normalizeName(alias);
	if (!normalized) return;
	tx.insert(itemAliases)
		.values({ itemId, alias: alias.trim(), normalizedAlias: normalized, source })
		.onConflictDoNothing()
		.run();
}

/** Rename; the old name stays findable as an alias. */
export function renameItem(tx: Tx, actor: Actor, itemId: number, name: string): void {
	const item = activeItem(tx, itemId);
	const display = displayName(name);
	const normalized = normalizeName(display);
	if (!normalized) throw new MutationError(400, 'name required');
	if (nameTaken(tx, normalized, itemId)) throw new MutationError(409, 'name taken');
	tx.update(items)
		.set({ name: display, normalizedName: normalized })
		.where(eq(items.id, itemId))
		.run();
	// the new name shouldn't also be an alias; the old one becomes one
	tx.delete(itemAliases)
		.where(and(eq(itemAliases.itemId, itemId), eq(itemAliases.normalizedAlias, normalized)))
		.run();
	if (item.normalizedName !== normalized) addAliasRow(tx, itemId, item.name.toLowerCase(), 'user');
	logEvent(tx, actor, 'item_renamed', { itemId, payload: { from: item.name, to: display } });
}

export function addAlias(tx: Tx, actor: Actor, itemId: number, alias: string): void {
	const item = activeItem(tx, itemId);
	const normalized = normalizeName(alias);
	if (!normalized || normalized === item.normalizedName) return;
	if (nameTaken(tx, normalized, itemId)) throw new MutationError(409, 'alias taken');
	addAliasRow(tx, itemId, alias, 'user');
	logEvent(tx, actor, 'alias_added', { itemId, payload: { alias: alias.trim() } });
}

export function removeAlias(tx: Tx, actor: Actor, aliasId: number): void {
	const alias = tx.select().from(itemAliases).where(eq(itemAliases.id, aliasId)).get();
	if (!alias) return;
	tx.delete(itemAliases).where(eq(itemAliases.id, aliasId)).run();
	logEvent(tx, actor, 'alias_removed', { itemId: alias.itemId, payload: { alias: alias.alias } });
}

/**
 * Merge a duplicate (`fromId`) into the product to keep (`intoId`): list entries, recipe lines,
 * check decisions, dates, aliases and history all move over; the duplicate's name becomes an
 * alias; the duplicate is archived. History (events) is re-pointed so learning keeps counting it.
 */
export function mergeItems(tx: Tx, actor: Actor, fromId: number, intoId: number): void {
	if (fromId === intoId) throw new MutationError(400, 'same item');
	const from = activeItem(tx, fromId);
	activeItem(tx, intoId);

	// list entries: fold open ones into an open entry of the kept product, re-point the rest
	for (const entry of tx.select().from(listEntries).where(eq(listEntries.itemId, fromId)).all()) {
		const open =
			entry.status === 'open'
				? tx
						.select()
						.from(listEntries)
						.where(
							and(
								eq(listEntries.listId, entry.listId),
								eq(listEntries.itemId, intoId),
								eq(listEntries.status, 'open')
							)
						)
						.get()
				: undefined;
		if (open) mergeInto(tx, entry, open);
		else tx.update(listEntries).set({ itemId: intoId }).where(eq(listEntries.id, entry.id)).run();
	}

	// recipe lines: keep the kept product's line if a recipe has both
	const withInto = new Set(
		tx
			.select({ recipeId: recipeIngredients.recipeId })
			.from(recipeIngredients)
			.where(eq(recipeIngredients.itemId, intoId))
			.all()
			.map((r) => r.recipeId)
	);
	for (const line of tx
		.select()
		.from(recipeIngredients)
		.where(eq(recipeIngredients.itemId, fromId))
		.all()) {
		if (withInto.has(line.recipeId))
			tx.delete(recipeIngredients).where(eq(recipeIngredients.id, line.id)).run();
		else
			tx.update(recipeIngredients)
				.set({ itemId: intoId })
				.where(eq(recipeIngredients.id, line.id))
				.run();
	}

	// recipes using either product (also through sub-recipes) need their expanded lines again
	rebuildFlat(
		tx,
		tx
			.select({ recipeId: recipeIngredients.recipeId })
			.from(recipeIngredients)
			.where(eq(recipeIngredients.itemId, intoId))
			.all()
			.map((r) => r.recipeId)
	);

	// check decisions per meal (unique per meal + product)
	const checkedMeals = new Set(
		tx
			.select({ mealId: mealChecks.mealId })
			.from(mealChecks)
			.where(eq(mealChecks.itemId, intoId))
			.all()
			.map((r) => r.mealId)
	);
	for (const c of tx.select().from(mealChecks).where(eq(mealChecks.itemId, fromId)).all()) {
		if (checkedMeals.has(c.mealId)) tx.delete(mealChecks).where(eq(mealChecks.id, c.id)).run();
		else tx.update(mealChecks).set({ itemId: intoId }).where(eq(mealChecks.id, c.id)).run();
	}

	// dates: one per product; the kept product's own date wins
	const hasDate = tx.select().from(expiries).where(eq(expiries.itemId, intoId)).get();
	if (hasDate) tx.delete(expiries).where(eq(expiries.itemId, fromId)).run();
	else tx.update(expiries).set({ itemId: intoId }).where(eq(expiries.itemId, fromId)).run();

	// walking order: keep the kept product's place; take the duplicate's if it had none
	for (const stat of tx.select().from(itemStats).where(eq(itemStats.itemId, fromId)).all()) {
		const own = tx
			.select()
			.from(itemStats)
			.where(and(eq(itemStats.itemId, intoId), eq(itemStats.shopId, stat.shopId)))
			.get();
		if (!own)
			tx.insert(itemStats)
				.values({ ...stat, itemId: intoId })
				.run();
	}
	tx.delete(itemStats).where(eq(itemStats.itemId, fromId)).run();

	// names: the duplicate's aliases and its name become aliases of the kept product
	for (const a of tx.select().from(itemAliases).where(eq(itemAliases.itemId, fromId)).all()) {
		addAliasRow(tx, intoId, a.alias, a.source);
	}
	tx.delete(itemAliases).where(eq(itemAliases.itemId, fromId)).run();
	addAliasRow(tx, intoId, from.name.toLowerCase(), 'user');

	// history: re-point so skip rates, usual amounts and walking order keep counting it
	tx.update(events).set({ itemId: intoId }).where(eq(events.itemId, fromId)).run();
	tx.update(events)
		.set({ payload: sql`json_set(${events.payload}, '$.itemId', ${intoId})` })
		.where(
			and(
				eq(events.type, 'search_pick'),
				sql`json_extract(${events.payload}, '$.itemId') = ${fromId}`
			)
		)
		.run();

	// category: the kept product's own pick wins; take the duplicate's if it had none
	const into = activeItem(tx, intoId);
	if (!into.categorySource && from.categorySource)
		tx.update(items)
			.set({ categoryId: from.categoryId, categorySource: from.categorySource })
			.where(eq(items.id, intoId))
			.run();

	tx.update(items).set({ archivedAt: new Date().toISOString() }).where(eq(items.id, fromId)).run();
	logEvent(tx, actor, 'item_merged', {
		itemId: intoId,
		payload: { from: fromId, fromName: from.name, into: intoId }
	});
}

/** Remove a product from the catalog (archived; history is kept). Not while it's still in use. */
export function archiveItem(tx: Tx, actor: Actor, itemId: number): void {
	activeItem(tx, itemId);
	const onList = tx
		.select({ id: listEntries.id })
		.from(listEntries)
		.where(and(eq(listEntries.itemId, itemId), inArray(listEntries.status, ['open', 'not_bought'])))
		.get();
	if (onList) throw new MutationError(409, 'on list');
	const inRecipe = tx
		.select({ id: recipeIngredients.id })
		.from(recipeIngredients)
		.where(
			and(
				eq(recipeIngredients.itemId, itemId),
				sql`exists (select 1 from recipes r where r.id = ${recipeIngredients.recipeId} and r.archived_at is null)`
			)
		)
		.get();
	if (inRecipe) throw new MutationError(409, 'in recipe');
	tx.update(items).set({ archivedAt: new Date().toISOString() }).where(eq(items.id, itemId)).run();
	logEvent(tx, actor, 'item_archived', { itemId });
}

/** Placed products in the walking order of a list's current shop. */
export function walkingOrder(db: Reader, listId: number): { itemId: number; pos: number }[] {
	const shopId = currentShopId(db, listId);
	if (!shopId) return [];
	return db
		.select({ itemId: itemStats.itemId, pos: itemStats.orderPos })
		.from(itemStats)
		.innerJoin(items, eq(items.id, itemStats.itemId))
		.where(
			and(eq(itemStats.shopId, shopId), isNull(items.archivedAt), sql`${itemStats.orderWeight} > 0`)
		)
		.orderBy(itemStats.orderPos)
		.all();
}

/**
 * Move a product one place earlier (-1) or later (+1) in the walking order of the list's current
 * shop by swapping positions with its neighbour. Logged as events, so a recompute keeps the
 * correction.
 */
export function nudgeOrder(
	tx: Tx,
	actor: Actor,
	itemId: number,
	listId: number,
	direction: -1 | 1
): void {
	const shopId = currentShopId(tx, listId);
	const order = walkingOrder(tx, listId);
	const i = order.findIndex((o) => o.itemId === itemId);
	if (i < 0) throw new MutationError(409, 'not placed yet');
	const j = i + direction;
	if (j < 0 || j >= order.length) return;
	const [a, b] = [order[i], order[j]];
	// swapping equal positions would do nothing: nudge apart
	const posA = a.pos === b.pos ? b.pos + direction * 0.001 : b.pos;
	const posB = a.pos;
	for (const [id, pos] of [
		[a.itemId, posA],
		[b.itemId, posB]
	] as const) {
		tx.update(itemStats)
			.set({ orderPos: pos, updatedAt: new Date().toISOString() })
			.where(and(eq(itemStats.itemId, id), eq(itemStats.shopId, shopId!)))
			.run();
		logEvent(tx, actor, 'order_nudged', { itemId: id, listId, payload: { pos, shopId } });
	}
}

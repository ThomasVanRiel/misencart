import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { displayName, normalizeName } from '../../normalize';
import { isRecipeLine, type RecipeInput } from '../../recipes';
import type { Qty } from '../../quantity';
import type { RecipeIcon } from '../../recipe-icons';
import { readStructure, type RecipeStructure } from '../../structure';
import type { Db } from '../db/client';
import {
	itemAliases,
	items,
	recipeComponents,
	recipeFlat,
	recipeIngredients,
	recipePhotos,
	recipes
} from '../db/schema';
import { logEvent, MutationError, resolveItem, type Actor, type Tx } from '../list/mutations';
import { componentProblem, flattenRecipe, withAncestors, type RecipePart } from './flatten';

type Reader = Db | Tx;

export interface RecipeDetail {
	id: number;
	name: string;
	servings: number | null;
	instructions: string | null;
	originalText: string | null;
	minutes: number | null;
	/** the family's own icon pick; null = the author's (linked) or from the name */
	icon: string | null;
	/** a linked recipe's icon as its author picked it */
	linkedIcon: string | null;
	/** the family's own 1–5 stars, null = not rated */
	stars: number | null;
	/** the version of the family's photo of the result (`photoUrl`), null = none */
	photo: string | null;
	/** shared recipe from another family (read-only here), if linked */
	linkedPublicId: number | null;
	/** The structure as stored (possibly stale) */
	structure: RecipeStructure | null;
	ingredients: { itemId: number; name: string; qty: Qty; optional: boolean; position: number }[];
	/** sub-recipes, numbered in the same sequence as `ingredients` */
	components: {
		recipeId: number;
		name: string;
		multiplier: number;
		optional: boolean;
		position: number;
	}[];
}

export interface RecipeSummary {
	id: number;
	name: string;
	ingredientCount: number;
	minutes: number | null;
	/** the family's own icon pick; null = the author's or from the name (`recipeIcon`) */
	icon: string | null;
	/** a linked recipe's icon as its author picked it */
	linkedIcon: string | null;
	/** product ids it uses, sub-recipes included (the ingredient filter) */
	itemIds: number[];
	/** linked to a recipe another family shared */
	linked: boolean;
	/** meals planned from it in the last 8 weeks (search ranking) */
	freq: number;
	lastAddedAt: string | null;
	/** the last day it was marked made, if ever (sorting) */
	lastMade: string | null;
	/** the family's own 1–5 stars, null = not rated */
	stars: number | null;
}

/** Create or update a recipe; new product names are created as products. Returns its id. */
export function saveRecipe(db: Db, actor: Actor, input: RecipeInput): number {
	return db.transaction((tx) => saveRecipeTx(tx, actor, input));
}

export function saveRecipeTx(
	tx: Tx,
	actor: Actor,
	input: RecipeInput,
	options: { linked?: { publicId: number; version: string; icon: RecipeIcon | null } } = {}
): number {
	const name = displayName(input.name);
	let id = input.id;
	const fields = {
		name,
		normalizedName: normalizeName(name),
		servings: input.servings,
		instructions: input.instructions,
		...(input.minutes !== undefined ? { minutes: input.minutes } : {}),
		...(options.linked
			? {
					linkedPublicId: options.linked.publicId,
					linkedVersion: options.linked.version,
					linkedIcon: options.linked.icon
				}
			: {})
	};

	const componentIds = input.ingredients.filter(isRecipeLine).map((c) => c.recipe.id);
	for (const cid of new Set(componentIds)) {
		const exists = tx.select({ id: recipes.id }).from(recipes).where(eq(recipes.id, cid)).get();
		if (!exists) throw new MutationError(404, 'sub-recipe not found');
	}
	const problem = componentProblem(id, componentIds, componentsOf(tx));
	if (problem) throw new MutationError(400, problem === 'cycle' ? 'recipe loop' : 'too deep');

	if (id) {
		const existing = tx
			.select({ id: recipes.id, linkedPublicId: recipes.linkedPublicId })
			.from(recipes)
			.where(and(eq(recipes.id, id), isNull(recipes.archivedAt)))
			.get();
		if (!existing) throw new MutationError(404, 'recipe not found');
		if (existing.linkedPublicId && !options.linked) throw new MutationError(409, 'linked recipe');
		tx.update(recipes)
			.set({ ...fields, updatedAt: new Date().toISOString() })
			.where(eq(recipes.id, id))
			.run();
		tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id)).run();
		tx.delete(recipeComponents).where(eq(recipeComponents.recipeId, id)).run();
	} else {
		id = tx
			.insert(recipes)
			.values({ ...fields, originalText: input.originalText ?? null })
			.returning({ id: recipes.id })
			.get().id;
	}

	const seen = new Set<number>();
	const seenComponents = new Set<number>();
	const itemIds: number[] = [];
	input.ingredients.forEach((ing, position) => {
		if (isRecipeLine(ing)) {
			if (seenComponents.has(ing.recipe.id)) return;
			seenComponents.add(ing.recipe.id);
			tx.insert(recipeComponents)
				.values({
					recipeId: id,
					componentId: ing.recipe.id,
					multiplier: ing.multiplier,
					optional: ing.optional,
					position
				})
				.run();
			return;
		}
		const item = resolveItem(tx, actor, ing.item);
		itemIds[position] = item.id;
		// The same product twice in one recipe: keep the first line.
		if (seen.has(item.id)) return;
		seen.add(item.id);
		tx.insert(recipeIngredients)
			.values({
				recipeId: id,
				itemId: item.id,
				qty: ing.qty,
				optional: ing.optional,
				position
			})
			.run();
	});

	// Pasted lines: remember the English names so the next import (and search) finds them.
	for (const imp of input.imports ?? []) {
		const itemId = itemIds[imp.index];
		if (!itemId) continue;
		logEvent(tx, actor, 'import_confirm', {
			itemId,
			payload: { source: imp.source, english: imp.english, recipeId: id }
		});
		addImportAlias(tx, itemId, imp.english);
	}

	rebuildFlat(tx, [id]);
	logEvent(tx, actor, options.linked ? 'recipe_synced' : 'recipe_saved', {
		payload: {
			recipeId: id,
			name,
			ingredients: seen.size,
			components: seenComponents.size,
			created: !input.id,
			...(options.linked ? { publicId: options.linked.publicId } : {})
		}
	});
	return id;
}

const componentsOf = (db: Reader) => {
	const edges = db
		.select({ recipeId: recipeComponents.recipeId, componentId: recipeComponents.componentId })
		.from(recipeComponents)
		.all();
	return (id: number) => edges.filter((e) => e.recipeId === id).map((e) => e.componentId);
};

/**
 * Recompute `recipe_flat` for these recipes and every recipe that uses them (all recipes when
 * `changed` is omitted).
 */
export function rebuildFlat(tx: Tx, changed?: number[]): void {
	const edges = tx.select().from(recipeComponents).all();
	const lines = tx.select().from(recipeIngredients).all();
	const ids = changed
		? [...withAncestors(changed, edges)]
		: tx
				.select({ id: recipes.id })
				.from(recipes)
				.all()
				.map((r) => r.id);
	const partsOf = (id: number): RecipePart[] => [
		...lines
			.filter((l) => l.recipeId === id)
			.map((l) => ({
				kind: 'item' as const,
				itemId: l.itemId,
				qty: l.qty,
				optional: l.optional,
				position: l.position
			})),
		...edges
			.filter((e) => e.recipeId === id)
			.map((e) => ({
				kind: 'recipe' as const,
				componentId: e.componentId,
				multiplier: e.multiplier,
				optional: e.optional,
				position: e.position
			}))
	];
	if (!ids.length) return;
	tx.delete(recipeFlat).where(inArray(recipeFlat.recipeId, ids)).run();
	for (const id of ids) {
		for (const line of flattenRecipe(id, partsOf)) {
			tx.insert(recipeFlat)
				.values({ recipeId: id, ...line })
				.run();
		}
	}
}

/** Recipes that use `id` as a sub-recipe (for "Gebruikt in …"). */
export function usedIn(db: Reader, id: number): { id: number; name: string }[] {
	return db
		.select({ id: recipes.id, name: recipes.name })
		.from(recipeComponents)
		.innerJoin(recipes, eq(recipes.id, recipeComponents.recipeId))
		.where(and(eq(recipeComponents.componentId, id), isNull(recipes.archivedAt)))
		.orderBy(asc(recipes.name))
		.all();
}

/** "Icoon": the family's pick for this recipe, also for a linked (read-only) one; null = automatic. */
export function setRecipeIcon(tx: Tx, actor: Actor, recipeId: number, icon: RecipeIcon | null) {
	const recipe = tx
		.select({ icon: recipes.icon })
		.from(recipes)
		.where(and(eq(recipes.id, recipeId), isNull(recipes.archivedAt)))
		.get();
	if (!recipe) throw new MutationError(404, 'recipe not found');
	if (recipe.icon === icon) return;
	tx.update(recipes).set({ icon }).where(eq(recipes.id, recipeId)).run();
	logEvent(tx, actor, 'recipe_icon_set', { payload: { recipeId, icon, from: recipe.icon } });
}

/**
 * "Volgende keer": the family's note on a recipe, also on a linked (read-only) one. Empty clears
 * it. Never part of what's shared.
 */
export function setRecipeNote(tx: Tx, actor: Actor, recipeId: number, note: string | null) {
	const recipe = tx
		.select({ note: recipes.note })
		.from(recipes)
		.where(and(eq(recipes.id, recipeId), isNull(recipes.archivedAt)))
		.get();
	if (!recipe) throw new MutationError(404, 'recipe not found');
	const text = note?.trim() || null;
	if (recipe.note === text) return;
	tx.update(recipes)
		.set({
			note: text,
			noteBy: text ? actor.memberId : null,
			noteAt: text ? new Date().toISOString() : null
		})
		.where(eq(recipes.id, recipeId))
		.run();
	logEvent(tx, actor, 'recipe_note_set', { payload: { recipeId, note: text, from: recipe.note } });
}

/** The family's 1–5 stars, also on a linked (read-only) recipe; null clears. Never shared. */
export function setRecipeStars(tx: Tx, actor: Actor, recipeId: number, stars: number | null) {
	const recipe = tx
		.select({ stars: recipes.stars })
		.from(recipes)
		.where(and(eq(recipes.id, recipeId), isNull(recipes.archivedAt)))
		.get();
	if (!recipe) throw new MutationError(404, 'recipe not found');
	if (recipe.stars === stars) return;
	tx.update(recipes).set({ stars }).where(eq(recipes.id, recipeId)).run();
	logEvent(tx, actor, 'recipe_stars_set', { payload: { recipeId, stars, from: recipe.stars } });
}

export function archiveRecipe(db: Db, actor: Actor, id: number): void {
	db.transaction((tx) => {
		const changed = tx
			.update(recipes)
			.set({ archivedAt: new Date().toISOString() })
			.where(and(eq(recipes.id, id), isNull(recipes.archivedAt)))
			.run().changes;
		if (changed) logEvent(tx, actor, 'recipe_archived', { payload: { recipeId: id } });
	});
}

/** A recipe with its lines; archived ones only with `includeArchived` (sub-recipes still in use). */
export function getRecipe(db: Reader, id: number, includeArchived = false): RecipeDetail | null {
	const recipe = db
		.select()
		.from(recipes)
		.where(and(eq(recipes.id, id), includeArchived ? undefined : isNull(recipes.archivedAt)))
		.get();
	if (!recipe) return null;
	const ingredients = db
		.select({
			itemId: recipeIngredients.itemId,
			name: items.name,
			qty: recipeIngredients.qty,
			optional: recipeIngredients.optional,
			position: recipeIngredients.position
		})
		.from(recipeIngredients)
		.innerJoin(items, eq(items.id, recipeIngredients.itemId))
		.where(eq(recipeIngredients.recipeId, id))
		.orderBy(asc(recipeIngredients.position))
		.all();
	const components = db
		.select({
			recipeId: recipeComponents.componentId,
			name: recipes.name,
			multiplier: recipeComponents.multiplier,
			optional: recipeComponents.optional,
			position: recipeComponents.position
		})
		.from(recipeComponents)
		.innerJoin(recipes, eq(recipes.id, recipeComponents.componentId))
		.where(eq(recipeComponents.recipeId, id))
		.orderBy(asc(recipeComponents.position))
		.all();
	const photo = db
		.select({ version: recipePhotos.version })
		.from(recipePhotos)
		.where(eq(recipePhotos.recipeId, id))
		.get();
	return {
		id: recipe.id,
		name: recipe.name,
		servings: recipe.servings,
		instructions: recipe.instructions,
		originalText: recipe.originalText,
		minutes: recipe.minutes,
		icon: recipe.icon,
		linkedIcon: recipe.linkedIcon,
		stars: recipe.stars,
		photo: photo?.version ?? null,
		linkedPublicId: recipe.linkedPublicId,
		structure: readStructure(recipe.structure),
		ingredients,
		components
	};
}

export function listRecipes(db: Db, now = new Date()): RecipeSummary[] {
	const since = new Date(now.getTime() - 56 * 86_400_000).toISOString();
	const freq = sql<number>`(select count(*) from meals m where m.recipe_id = "recipes"."id" and m.created_at >= ${since})`;
	return db
		.select({
			id: recipes.id,
			name: recipes.name,
			ingredientCount: sql<number>`(select count(*) from recipe_flat rf where rf.recipe_id = "recipes"."id")`,
			minutes: recipes.minutes,
			icon: recipes.icon,
			linkedIcon: recipes.linkedIcon,
			itemIds: sql<
				string | null
			>`(select group_concat(rf.item_id) from recipe_flat rf where rf.recipe_id = "recipes"."id")`,
			linked: sql<boolean>`"recipes"."linked_public_id" is not null`,
			stars: recipes.stars,
			freq,
			lastAddedAt: sql<
				string | null
			>`(select max(m.created_at) from meals m where m.recipe_id = "recipes"."id")`,
			lastMade: sql<
				string | null
			>`(select max(m.date) from meals m where m.recipe_id = "recipes"."id" and m.status = 'made')`
		})
		.from(recipes)
		.where(isNull(recipes.archivedAt))
		.orderBy(desc(freq), asc(recipes.name))
		.all()
		.map((r) => ({
			...r,
			itemIds: r.itemIds ? r.itemIds.split(',').map(Number) : [],
			linked: Boolean(r.linked)
		}));
}

/** "onions" → alias of Uien, unless it is the name already or belongs to another product. */
function addImportAlias(tx: Tx, itemId: number, english: string) {
	const alias = english.trim().toLowerCase();
	const normalized = normalizeName(alias);
	if (normalized.length < 3) return;
	const taken =
		tx
			.select({ id: items.id })
			.from(items)
			.where(and(eq(items.normalizedName, normalized), isNull(items.archivedAt)))
			.get() ??
		tx
			.select({ id: itemAliases.itemId })
			.from(itemAliases)
			.where(eq(itemAliases.normalizedAlias, normalized))
			.get();
	if (taken) return;
	tx.insert(itemAliases)
		.values({ itemId, alias, normalizedAlias: normalized, source: 'import' })
		.onConflictDoNothing()
		.run();
}

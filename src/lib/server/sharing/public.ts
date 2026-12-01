/**
 * Shared ("public") recipes. A family can share a recipe with every family on the server and
 * the public page. The shared copy lives in the system database and uses product *names*;
 * another family links it: it becomes a read-only recipe in their database whose names are
 * matched to their own products, re-matched lazily whenever the author changes it.
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { CookLine, CookRecipe } from '../../cooking';
import { displayName, normalizeName } from '../../normalize';
import type { Qty } from '../../quantity';
import { isRecipeIcon, type RecipeIcon } from '../../recipe-icons';
import type { IngredientInput } from '../../recipes';
import type { Db } from '../db/client';
import { items, recipeIngredients, recipes } from '../db/schema';
import { logEvent, MutationError, type Actor, type Tx } from '../list/mutations';
import { getRecipe, saveRecipeTx } from '../recipes/recipes';
import { MAX_RECIPE_DEPTH } from '../recipes/flatten';
import type { SystemDb } from '../system/households';
import { households, publicRecipeLines, publicRecipes, type PublicRecipe } from '../system/schema';
import { adoptStructure, structureStatus } from '../recipes/structure';
import { readStructure } from '../../structure';
import { assignSlug } from './slugs';

export interface PublicLine {
	kind: 'item' | 'recipe';
	name: string;
	qty: Qty;
	optional: boolean;
	/** sub-recipes: the shared recipe and its factor */
	componentId: number | null;
	multiplier: number;
}

export interface PublicSummary {
	id: number;
	/** the URL: /public/<slug> */
	slug: string;
	name: string;
	author: string | null;
	servings: number | null;
	minutes: number | null;
	/** the author's icon pick; null = from the name */
	icon: RecipeIcon | null;
	/** every product, sub-recipes included */
	ingredients: string[];
	/** names of direct sub-recipes */
	components: string[];
	updatedAt: string;
}

export interface PublicDetail extends PublicSummary {
	instructions: string | null;
	lines: PublicLine[];
	householdId: number;
	sourceRecipeId: number;
}

export interface PublicFilters {
	q?: string;
	author?: string;
	ingredient?: string;
	/** at most this many minutes (recipes without a time are left out) */
	maxMinutes?: number;
}

// --- publishing (author side) ---

/** Is this recipe of `householdId` shared? With which author name. */
export function shareState(
	system: SystemDb,
	householdId: number,
	recipeId: number
): { publicId: number; slug: string; author: string | null } | null {
	const row = system
		.select({ id: publicRecipes.id, slug: publicRecipes.slug, author: publicRecipes.author })
		.from(publicRecipes)
		.where(
			and(
				eq(publicRecipes.householdId, householdId),
				eq(publicRecipes.sourceRecipeId, recipeId),
				isNull(publicRecipes.removedAt)
			)
		)
		.get();
	return row ? { publicId: row.id, slug: row.slug ?? String(row.id), author: row.author } : null;
}

/**
 * Share a recipe (again, with its current contents). Sub-recipes are shared along with it,
 * except ones linked from another family, which point at their shared original.
 */
export function publishRecipe(
	system: SystemDb,
	db: Db,
	actor: Actor,
	householdId: number,
	recipeId: number,
	author: string | null,
	now = new Date(),
	path: number[] = []
): number {
	// a sub-recipe may be archived and still be part of the recipe being shared
	const recipe = getRecipe(db, recipeId, path.length > 0);
	if (!recipe) throw new MutationError(404, 'recipe not found');
	if (recipe.linkedPublicId) return recipe.linkedPublicId;
	if (path.includes(recipeId) || path.length > MAX_RECIPE_DEPTH)
		throw new MutationError(400, 'recipe loop');

	const componentIds = new Map<number, number>();
	for (const c of recipe.components) {
		componentIds.set(
			c.recipeId,
			publishRecipe(system, db, actor, householdId, c.recipeId, author, now, [...path, recipeId])
		);
	}

	const at = now.toISOString();
	const authorName = author ? displayName(author).slice(0, 60) : null;
	const fields = {
		name: recipe.name,
		normalizedName: normalizeName(recipe.name),
		author: authorName,
		normalizedAuthor: authorName ? normalizeName(authorName) : null,
		servings: recipe.servings,
		minutes: recipe.minutes,
		instructions: recipe.instructions,
		icon: isRecipeIcon(recipe.icon) ? recipe.icon : null,
		// only a structure that still fits the recipe; refs follow the lines' order
		structure: structureStatus(recipe) === 'current' ? recipe.structure : null,
		updatedAt: at,
		removedAt: null
	};
	const publicId = system.transaction((tx) => {
		const existing = tx
			.select({ id: publicRecipes.id })
			.from(publicRecipes)
			.where(
				and(eq(publicRecipes.householdId, householdId), eq(publicRecipes.sourceRecipeId, recipeId))
			)
			.get();
		const id = existing
			? (tx.update(publicRecipes).set(fields).where(eq(publicRecipes.id, existing.id)).run(),
				existing.id)
			: tx
					.insert(publicRecipes)
					.values({ ...fields, householdId, sourceRecipeId: recipeId, createdAt: at })
					.returning({ id: publicRecipes.id })
					.get().id;
		assignSlug(tx, id, recipe.name, authorName);
		tx.delete(publicRecipeLines).where(eq(publicRecipeLines.publicRecipeId, id)).run();
		for (const ing of recipe.ingredients) {
			tx.insert(publicRecipeLines)
				.values({
					publicRecipeId: id,
					position: ing.position,
					name: ing.name,
					normalizedName: normalizeName(ing.name),
					qty: ing.qty,
					optional: ing.optional
				})
				.run();
		}
		for (const c of recipe.components) {
			tx.insert(publicRecipeLines)
				.values({
					publicRecipeId: id,
					position: c.position,
					componentId: componentIds.get(c.recipeId)!,
					multiplier: c.multiplier,
					optional: c.optional
				})
				.run();
		}
		return id;
	});
	if (!path.length) {
		db.transaction((tx) =>
			logEvent(tx, actor, 'recipe_published', {
				payload: { recipeId, publicId, author: authorName }
			})
		);
	}
	return publicId;
}

/** Stop sharing. Families that linked it keep it as their own recipe (on their next sync). */
export function unpublishRecipe(
	system: SystemDb,
	db: Db,
	actor: Actor,
	householdId: number,
	recipeId: number,
	now = new Date()
): void {
	const changed = system
		.update(publicRecipes)
		.set({ removedAt: now.toISOString() })
		.where(
			and(
				eq(publicRecipes.householdId, householdId),
				eq(publicRecipes.sourceRecipeId, recipeId),
				isNull(publicRecipes.removedAt)
			)
		)
		.run().changes;
	if (changed)
		db.transaction((tx) => logEvent(tx, actor, 'recipe_unpublished', { payload: { recipeId } }));
}

// --- server admin (`/admin`) ---

export interface AdminShared {
	id: number;
	name: string;
	author: string | null;
	householdId: number;
	family: string;
	updatedAt: string;
}

/** Every recipe currently shared, with the family that shares it (only `/admin` sees that). */
export function listSharedForAdmin(system: SystemDb): AdminShared[] {
	return system
		.select({
			id: publicRecipes.id,
			name: publicRecipes.name,
			author: publicRecipes.author,
			householdId: publicRecipes.householdId,
			family: households.name,
			updatedAt: publicRecipes.updatedAt
		})
		.from(publicRecipes)
		.innerJoin(households, eq(households.id, publicRecipes.householdId))
		.where(isNull(publicRecipes.removedAt))
		.orderBy(asc(publicRecipes.normalizedName))
		.all();
}

/**
 * The server admin takes a shared recipe off the server: the same as the author switching
 * sharing off (linked copies become their families' own). The author can share it again.
 * Returns the author family and recipe, so the caller can log it in their database.
 */
export function removeSharedByAdmin(
	system: SystemDb,
	publicId: number,
	now = new Date()
): { householdId: number; recipeId: number } | null {
	const row = system
		.update(publicRecipes)
		.set({ removedAt: now.toISOString() })
		.where(and(eq(publicRecipes.id, publicId), isNull(publicRecipes.removedAt)))
		.returning({ householdId: publicRecipes.householdId, recipeId: publicRecipes.sourceRecipeId })
		.get();
	return row ?? null;
}

/** Log the admin's removal in the author family's event log. */
export function logAdminRemoval(db: Db, recipeId: number): void {
	db.transaction((tx) =>
		logEvent(tx, { memberId: null }, 'recipe_unpublished', {
			payload: { recipeId, reason: 'admin' }
		})
	);
}

/** After saving a shared recipe: share the new version, keeping the author name. */
export function republishIfShared(
	system: SystemDb,
	db: Db,
	actor: Actor,
	householdId: number,
	recipeId: number
): void {
	const state = shareState(system, householdId, recipeId);
	if (state) publishRecipe(system, db, actor, householdId, recipeId, state.author);
}

// --- browsing (public page) ---

function liveRecipes(system: SystemDb, ids?: number[]): PublicRecipe[] {
	return system
		.select({ r: publicRecipes })
		.from(publicRecipes)
		.innerJoin(households, eq(households.id, publicRecipes.householdId))
		.where(
			and(
				isNull(publicRecipes.removedAt),
				isNull(households.disabledAt),
				ids ? inArray(publicRecipes.id, ids) : undefined
			)
		)
		.orderBy(asc(publicRecipes.normalizedName))
		.all()
		.map((row) => row.r);
}

function linesById(system: SystemDb): Map<number, (typeof publicRecipeLines.$inferSelect)[]> {
	const map = new Map<number, (typeof publicRecipeLines.$inferSelect)[]>();
	for (const l of system
		.select()
		.from(publicRecipeLines)
		.orderBy(asc(publicRecipeLines.position))
		.all()) {
		map.set(l.publicRecipeId, [...(map.get(l.publicRecipeId) ?? []), l]);
	}
	return map;
}

/** All shared recipes (live, of enabled families), with their products and sub-recipes. */
export function listPublic(system: SystemDb): PublicSummary[] {
	const rows = liveRecipes(system);
	const all = new Map(
		system
			.select({ id: publicRecipes.id, name: publicRecipes.name })
			.from(publicRecipes)
			.all()
			.map((r) => [r.id, r.name])
	);
	const lines = linesById(system);
	const products = (id: number, path: number[]): string[] => {
		const out: string[] = [];
		for (const l of lines.get(id) ?? []) {
			if (l.name) out.push(l.name);
			else if (l.componentId && !path.includes(l.componentId) && path.length < MAX_RECIPE_DEPTH)
				out.push(...products(l.componentId, [...path, l.componentId]));
		}
		return out;
	};
	return rows.map((r) => ({
		id: r.id,
		slug: r.slug ?? String(r.id),
		name: r.name,
		author: r.author,
		servings: r.servings,
		minutes: r.minutes,
		icon: isRecipeIcon(r.icon) ? r.icon : null,
		ingredients: [...new Set(products(r.id, [r.id]))],
		components: (lines.get(r.id) ?? [])
			.filter((l) => l.componentId)
			.map((l) => all.get(l.componentId!) ?? ''),
		updatedAt: r.updatedAt
	}));
}

/** Filter the shared recipes (name, author, a product they use, time). Pure. */
export function filterPublic(list: PublicSummary[], f: PublicFilters): PublicSummary[] {
	const q = f.q ? normalizeName(f.q) : '';
	const author = f.author ? normalizeName(f.author) : '';
	const ingredient = f.ingredient ? normalizeName(f.ingredient) : '';
	return list.filter(
		(r) =>
			(!q ||
				normalizeName(r.name).includes(q) ||
				r.components.some((c) => normalizeName(c).includes(q))) &&
			(!author || normalizeName(r.author ?? '') === author) &&
			(!ingredient || r.ingredients.some((i) => normalizeName(i).includes(ingredient))) &&
			(f.maxMinutes === undefined || (r.minutes !== null && r.minutes <= f.maxMinutes))
	);
}

/** Authors with at least one shared recipe, for the filter. */
export function publicAuthors(list: PublicSummary[]): string[] {
	const byKey = new Map<string, string>();
	for (const r of list) {
		const key = normalizeName(r.author ?? '');
		if (key && !byKey.has(key)) byKey.set(key, r.author!);
	}
	return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'nl'));
}

export function getPublic(system: SystemDb, id: number): PublicDetail | null {
	const [row] = liveRecipes(system, [id]);
	if (!row) return null;
	const summary = listPublic(system).find((s) => s.id === id)!;
	const names = new Map(
		system
			.select({ id: publicRecipes.id, name: publicRecipes.name })
			.from(publicRecipes)
			.all()
			.map((r) => [r.id, r.name])
	);
	const lines = system
		.select()
		.from(publicRecipeLines)
		.where(eq(publicRecipeLines.publicRecipeId, id))
		.orderBy(asc(publicRecipeLines.position))
		.all();
	return {
		...summary,
		instructions: row.instructions,
		householdId: row.householdId,
		sourceRecipeId: row.sourceRecipeId,
		lines: lines.map((l) => ({
			kind: l.componentId ? 'recipe' : 'item',
			name: l.componentId ? (names.get(l.componentId) ?? '') : (l.name ?? ''),
			qty: l.qty,
			optional: l.optional,
			componentId: l.componentId,
			multiplier: l.multiplier
		}))
	};
}

/**
 * A shared recipe as the recipe viewer shows it, sub-recipes expanded in place (only ones still
 * shared). Line ids stand in for product ids: shared lines carry names, not this family's items.
 */
export function getPublicCook(system: SystemDb, id: number): CookRecipe | null {
	const build = (recipeId: number, path: number[]): CookRecipe | null => {
		const [row] = liveRecipes(system, [recipeId]);
		if (!row) return null;
		const lines = system
			.select()
			.from(publicRecipeLines)
			.where(eq(publicRecipeLines.publicRecipeId, recipeId))
			.orderBy(asc(publicRecipeLines.position))
			.all();
		return {
			id: row.id,
			name: row.name,
			servings: row.servings,
			minutes: row.minutes,
			instructions: row.instructions,
			originalText: null,
			linked: false,
			structure: readStructure(row.structure),
			structureStale: false,
			lines: lines.map((l): CookLine => {
				if (!l.componentId)
					return {
						kind: 'item',
						itemId: l.id,
						name: l.name ?? '',
						qty: l.qty,
						optional: l.optional
					};
				const sub =
					path.length <= MAX_RECIPE_DEPTH && !path.includes(l.componentId)
						? build(l.componentId, [...path, l.componentId])
						: null;
				return {
					kind: 'recipe',
					id: l.componentId,
					name: sub?.name ?? l.name ?? '',
					multiplier: l.multiplier,
					optional: l.optional,
					recipe: sub
				};
			})
		};
	};
	return build(id, [id]);
}

// --- linking (reader side) ---

interface PublicNode {
	recipe: PublicRecipe;
	lines: (typeof publicRecipeLines.$inferSelect)[];
}

/** A shared recipe and every sub-recipe it reaches (removed ones included, for unlinking). */
function loadTree(system: SystemDb, rootIds: number[]): Map<number, PublicNode> {
	const nodes = new Map<number, PublicNode>();
	let queue = [...new Set(rootIds)];
	for (let depth = 0; queue.length && depth <= MAX_RECIPE_DEPTH + 1; depth++) {
		const rows = system
			.select({ r: publicRecipes, disabled: households.disabledAt })
			.from(publicRecipes)
			.innerJoin(households, eq(households.id, publicRecipes.householdId))
			.where(inArray(publicRecipes.id, queue))
			.all();
		const lines = rows.length
			? system
					.select()
					.from(publicRecipeLines)
					.where(
						inArray(
							publicRecipeLines.publicRecipeId,
							rows.map((r) => r.r.id)
						)
					)
					.orderBy(asc(publicRecipeLines.position))
					.all()
			: [];
		const next: number[] = [];
		for (const { r } of rows) {
			const own = lines.filter((l) => l.publicRecipeId === r.id);
			nodes.set(r.id, { recipe: r, lines: own });
			for (const l of own) if (l.componentId && !nodes.has(l.componentId)) next.push(l.componentId);
		}
		queue = [...new Set(next)];
	}
	return nodes;
}

function linkedRecipe(tx: Tx, publicId: number) {
	return tx
		.select({ id: recipes.id, version: recipes.linkedVersion })
		.from(recipes)
		.where(and(eq(recipes.linkedPublicId, publicId), isNull(recipes.archivedAt)))
		.get();
}

/**
 * Make sure the family has an up-to-date copy of shared recipe `publicId`; returns its recipe
 * id. The family's own shared recipes are used directly.
 */
function ensureLinked(
	tx: Tx,
	actor: Actor,
	householdId: number,
	nodes: Map<number, PublicNode>,
	publicId: number,
	path: number[] = []
): number {
	const node = nodes.get(publicId);
	if (!node) throw new MutationError(404, 'shared recipe not found');
	const { recipe: pub } = node;
	if (pub.householdId === householdId) {
		const own = tx
			.select({ id: recipes.id })
			.from(recipes)
			.where(and(eq(recipes.id, pub.sourceRecipeId), isNull(recipes.archivedAt)))
			.get();
		if (own) return own.id;
	}
	const existing = linkedRecipe(tx, publicId);
	if (existing && existing.version === pub.updatedAt) return existing.id;
	if (path.includes(publicId) || path.length > MAX_RECIPE_DEPTH)
		throw new MutationError(400, 'recipe loop');

	// keep earlier matches ("Kippendijen" → the family's "Kip"), also after a merge or rename
	const previous = new Map<string, number>();
	if (existing) {
		for (const l of tx
			.select({ name: recipeIngredients.linkedName, itemId: recipeIngredients.itemId })
			.from(recipeIngredients)
			.innerJoin(items, eq(items.id, recipeIngredients.itemId))
			.where(and(eq(recipeIngredients.recipeId, existing.id), isNull(items.archivedAt)))
			.all()) {
			if (l.name) previous.set(normalizeName(l.name), l.itemId);
		}
	}

	const ingredients: IngredientInput[] = [];
	const imports: { index: number; name: string }[] = [];
	for (const l of node.lines) {
		if (l.componentId) {
			ingredients.push({
				recipe: {
					id: ensureLinked(tx, actor, householdId, nodes, l.componentId, [...path, publicId])
				},
				multiplier: l.multiplier,
				optional: l.optional
			});
		} else if (l.name) {
			const known = previous.get(normalizeName(l.name));
			imports.push({ index: ingredients.length, name: l.name });
			ingredients.push({
				item: known ? { id: known } : { name: l.name },
				qty: l.qty,
				optional: l.optional
			});
		}
	}
	const id = saveRecipeTx(
		tx,
		actor,
		{
			id: existing?.id,
			name: pub.name,
			servings: pub.servings,
			minutes: pub.minutes,
			instructions: pub.instructions,
			ingredients
		},
		{ linked: { publicId, version: pub.updatedAt, icon: isRecipeIcon(pub.icon) ? pub.icon : null } }
	);
	adoptStructure(tx, id, pub.structure);
	// remember the shared name on lines matched by id too
	for (const imp of imports) {
		tx.update(recipeIngredients)
			.set({ linkedName: imp.name })
			.where(and(eq(recipeIngredients.recipeId, id), eq(recipeIngredients.position, imp.index)))
			.run();
	}
	if (!existing)
		logEvent(tx, actor, 'recipe_linked', { payload: { recipeId: id, publicId, name: pub.name } });
	return id;
}

/** "Toevoegen aan mijn recepten": link a shared recipe; returns the family's recipe id. */
export function linkPublic(
	system: SystemDb,
	db: Db,
	actor: Actor,
	householdId: number,
	publicId: number
): number {
	const nodes = loadTree(system, [publicId]);
	const root = nodes.get(publicId);
	if (!root || root.recipe.removedAt) throw new MutationError(404, 'shared recipe not found');
	return db.transaction((tx) => ensureLinked(tx, actor, householdId, nodes, publicId));
}

/**
 * "Eigen kopie maken": the recipe stops following the shared one and becomes editable. The
 * author's icon stays, as the family's own pick (unless they picked one already).
 */
export function unlinkRecipe(tx: Tx, actor: Actor, recipeId: number, reason = 'copy'): void {
	const changed = tx
		.update(recipes)
		.set({
			linkedPublicId: null,
			linkedVersion: null,
			icon: sql`coalesce(${recipes.icon}, ${recipes.linkedIcon})`,
			linkedIcon: null
		})
		.where(and(eq(recipes.id, recipeId), isNull(recipes.archivedAt)))
		.run().changes;
	if (changed) logEvent(tx, actor, 'recipe_unlinked', { payload: { recipeId, reason } });
}

/**
 * Bring linked recipes up to date with what their authors shared. Recipes whose author stopped
 * sharing become the family's own. A disabled author family's recipes are left as they are.
 * Returns how many recipes changed.
 */
export function syncLinked(system: SystemDb, db: Db, householdId: number): number {
	const linked = db
		.select({ id: recipes.id, publicId: recipes.linkedPublicId, version: recipes.linkedVersion })
		.from(recipes)
		.where(isNull(recipes.archivedAt))
		.all()
		.filter((r): r is typeof r & { publicId: number } => r.publicId !== null);
	if (!linked.length) return 0;
	const current = new Map(
		system
			.select({
				id: publicRecipes.id,
				updatedAt: publicRecipes.updatedAt,
				removedAt: publicRecipes.removedAt,
				disabled: households.disabledAt
			})
			.from(publicRecipes)
			.innerJoin(households, eq(households.id, publicRecipes.householdId))
			.where(
				inArray(
					publicRecipes.id,
					linked.map((l) => l.publicId)
				)
			)
			.all()
			.map((r) => [r.id, r])
	);
	const gone = linked.filter((l) => {
		const c = current.get(l.publicId);
		return !c || c.removedAt;
	});
	const stale = linked.filter((l) => {
		const c = current.get(l.publicId);
		return c && !c.removedAt && !c.disabled && c.updatedAt !== l.version;
	});
	if (!gone.length && !stale.length) return 0;

	const nodes = loadTree(
		system,
		stale.map((s) => s.publicId)
	);
	const actor: Actor = { memberId: null };
	db.transaction((tx) => {
		for (const g of gone) unlinkRecipe(tx, actor, g.id, 'unshared');
		for (const s of stale) ensureLinked(tx, actor, householdId, nodes, s.publicId);
	});
	return gone.length + stale.length;
}

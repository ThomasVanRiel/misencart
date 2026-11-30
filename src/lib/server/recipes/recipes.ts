import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { displayName, normalizeName } from '../../normalize';
import type { RecipeInput } from '../../recipes';
import type { Qty } from '../../quantity';
import type { Db } from '../db/client';
import { items, recipeIngredients, recipes } from '../db/schema';
import { logEvent, MutationError, resolveItem, type Actor } from '../list/mutations';

export interface RecipeDetail {
	id: number;
	name: string;
	servings: number | null;
	instructions: string | null;
	originalText: string | null;
	ingredients: { itemId: number; name: string; qty: Qty; optional: boolean }[];
}

export interface RecipeSummary {
	id: number;
	name: string;
	ingredientCount: number;
	/** meals planned from it in the last 8 weeks (search ranking) */
	freq: number;
	lastAddedAt: string | null;
}

/** Create or update a recipe; new product names are created as products. Returns its id. */
export function saveRecipe(db: Db, actor: Actor, input: RecipeInput): number {
	return db.transaction((tx) => {
		const name = displayName(input.name);
		let id = input.id;
		if (id) {
			const existing = tx
				.select({ id: recipes.id })
				.from(recipes)
				.where(and(eq(recipes.id, id), isNull(recipes.archivedAt)))
				.get();
			if (!existing) throw new MutationError(404, 'recipe not found');
			tx.update(recipes)
				.set({
					name,
					normalizedName: normalizeName(name),
					servings: input.servings,
					instructions: input.instructions,
					updatedAt: new Date().toISOString()
				})
				.where(eq(recipes.id, id))
				.run();
			tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id)).run();
		} else {
			id = tx
				.insert(recipes)
				.values({
					name,
					normalizedName: normalizeName(name),
					servings: input.servings,
					instructions: input.instructions
				})
				.returning({ id: recipes.id })
				.get().id;
		}

		const seen = new Set<number>();
		input.ingredients.forEach((ing, position) => {
			const item = resolveItem(tx, actor, ing.item);
			// The same product twice in one recipe: keep the first line.
			if (seen.has(item.id)) return;
			seen.add(item.id);
			tx.insert(recipeIngredients)
				.values({ recipeId: id, itemId: item.id, qty: ing.qty, optional: ing.optional, position })
				.run();
		});

		logEvent(tx, actor, 'recipe_saved', {
			payload: { recipeId: id, name, ingredients: seen.size, created: !input.id }
		});
		return id;
	});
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

export function getRecipe(db: Db, id: number): RecipeDetail | null {
	const recipe = db
		.select()
		.from(recipes)
		.where(and(eq(recipes.id, id), isNull(recipes.archivedAt)))
		.get();
	if (!recipe) return null;
	const ingredients = db
		.select({
			itemId: recipeIngredients.itemId,
			name: items.name,
			qty: recipeIngredients.qty,
			optional: recipeIngredients.optional
		})
		.from(recipeIngredients)
		.innerJoin(items, eq(items.id, recipeIngredients.itemId))
		.where(eq(recipeIngredients.recipeId, id))
		.orderBy(asc(recipeIngredients.position))
		.all();
	return {
		id: recipe.id,
		name: recipe.name,
		servings: recipe.servings,
		instructions: recipe.instructions,
		originalText: recipe.originalText,
		ingredients
	};
}

export function listRecipes(db: Db, now = new Date()): RecipeSummary[] {
	const since = new Date(now.getTime() - 56 * 86_400_000).toISOString();
	return db
		.select({
			id: recipes.id,
			name: recipes.name,
			ingredientCount: sql<number>`(select count(*) from recipe_ingredients ri where ri.recipe_id = "recipes"."id")`,
			freq: sql<number>`(select count(*) from meals m where m.recipe_id = "recipes"."id" and m.created_at >= ${since})`,
			lastAddedAt: sql<
				string | null
			>`(select max(m.created_at) from meals m where m.recipe_id = "recipes"."id")`
		})
		.from(recipes)
		.where(isNull(recipes.archivedAt))
		.orderBy(desc(sql`4`), asc(recipes.name))
		.all();
}

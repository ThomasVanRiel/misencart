import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { requireMember } from '#lib/server/auth/guard.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { meals } from '#lib/server/db/schema.ts';
import { getCatalog } from '#lib/server/list/queries.ts';
import { getCookRecipe } from '#lib/server/recipes/cook.ts';
import { recipeHistory } from '#lib/server/recipes/history.ts';
import { getRecipe, listRecipes, usedIn } from '#lib/server/recipes/recipes.ts';
import { getPublic, shareState } from '#lib/server/sharing/public.ts';
import { syncFamily } from '#lib/server/sharing/sync.ts';
import { toIsoDate } from '#lib/week.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals, url }) => {
	const { db, household, session } = requireMember(locals);
	syncFamily(household.id, db);
	const recipes = listRecipes(db).map((r) => ({ ...r, aliases: [] as string[], usualQty: null }));
	const base = { catalog: getCatalog(db), me: session.memberName };
	if (params.id === 'new') {
		// "Maak er een recept van" from a free-text meal: start from its title, link it on save
		const mealId = Number(url.searchParams.get('meal'));
		const meal = Number.isSafeInteger(mealId)
			? db
					.select({ id: meals.id, title: meals.title, date: meals.date, recipeId: meals.recipeId })
					.from(meals)
					.where(eq(meals.id, mealId))
					.get()
			: undefined;
		const forMeal =
			meal && !meal.recipeId ? { id: meal.id, title: meal.title, date: meal.date } : null;
		return {
			...base,
			recipe: null,
			cook: null,
			recipes,
			share: null,
			linked: null,
			usedIn: [],
			history: null,
			forMeal
		};
	}
	const recipe = getRecipe(db, Number(params.id));
	if (!recipe) error(404);
	const system = getSystem();
	const original = recipe.linkedPublicId ? getPublic(system, recipe.linkedPublicId) : null;
	return {
		...base,
		recipe,
		/** for the viewer: sub-recipes expanded */
		cook: getCookRecipe(db, recipe.id),
		// sub-recipe candidates: anything but itself
		recipes: recipes.filter((r) => r.id !== recipe.id),
		share: shareState(system, household.id, recipe.id),
		linked: recipe.linkedPublicId
			? {
					publicId: recipe.linkedPublicId,
					slug: original?.slug ?? String(recipe.linkedPublicId),
					author: original?.author ?? null
				}
			: null,
		usedIn: usedIn(db, recipe.id),
		history: recipeHistory(db, recipe.id, toIsoDate(new Date())),
		forMeal: null
	};
};

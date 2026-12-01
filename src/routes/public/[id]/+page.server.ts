import { error } from '@sveltejs/kit';
import { getSystem } from '#lib/server/db/index.ts';
import { getPublic, getPublicCook } from '#lib/server/sharing/public.ts';
import { recipes } from '#lib/server/db/schema.ts';
import { and, eq, isNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';

/** One shared recipe, readable without signing in. */
export const load: PageServerLoad = ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(404);
	const recipe = getPublic(getSystem(), id);
	if (!recipe) error(404);
	const { session, household, db } = locals;
	const signedIn = !!(session?.memberId && household && db);
	// already in this family's recipes (their own, or linked earlier)?
	let mine: number | null = null;
	if (signedIn && household && db) {
		if (recipe.householdId === household.id) mine = recipe.sourceRecipeId;
		else
			mine =
				db
					.select({ id: recipes.id })
					.from(recipes)
					.where(and(eq(recipes.linkedPublicId, id), isNull(recipes.archivedAt)))
					.get()?.id ?? null;
	}
	// which family shared it, and their recipe id, stay on the server
	const shown = {
		id: recipe.id,
		name: recipe.name,
		author: recipe.author,
		servings: recipe.servings,
		minutes: recipe.minutes,
		icon: recipe.icon,
		instructions: recipe.instructions,
		ingredients: recipe.ingredients,
		lines: recipe.lines
	};
	// for the viewer: sub-recipes expanded
	const cook = getPublicCook(getSystem(), id)!;
	return { recipe: shown, cook, signedIn, mine };
};

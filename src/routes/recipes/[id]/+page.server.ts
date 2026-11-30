import { error } from '@sveltejs/kit';
import { requireMember } from '#lib/server/auth/guard.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { getCatalog } from '#lib/server/list/queries.ts';
import { getRecipe, listRecipes, usedIn } from '#lib/server/recipes/recipes.ts';
import { getPublic, shareState } from '#lib/server/sharing/public.ts';
import { syncFamily } from '#lib/server/sharing/sync.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const { db, household, session } = requireMember(locals);
	syncFamily(household.id, db);
	const recipes = listRecipes(db).map((r) => ({ ...r, aliases: [] as string[], usualQty: null }));
	const base = { catalog: getCatalog(db), me: session.memberName };
	if (params.id === 'new')
		return { ...base, recipe: null, recipes, share: null, linked: null, usedIn: [] };
	const recipe = getRecipe(db, Number(params.id));
	if (!recipe) error(404);
	const system = getSystem();
	const original = recipe.linkedPublicId ? getPublic(system, recipe.linkedPublicId) : null;
	return {
		...base,
		recipe,
		// sub-recipe candidates: anything but itself
		recipes: recipes.filter((r) => r.id !== recipe.id),
		share: shareState(system, household.id, recipe.id),
		linked: recipe.linkedPublicId
			? { publicId: recipe.linkedPublicId, author: original?.author ?? null }
			: null,
		usedIn: usedIn(db, recipe.id)
	};
};

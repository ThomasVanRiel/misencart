import { error } from '@sveltejs/kit';
import { requireMember } from '#lib/server/auth/guard.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getCatalog } from '#lib/server/list/queries.ts';
import { getRecipe } from '#lib/server/recipes/recipes.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	requireMember(locals.session);
	const db = getDb();
	if (params.id === 'new') return { recipe: null, catalog: getCatalog(db) };
	const recipe = getRecipe(db, Number(params.id));
	if (!recipe) error(404);
	return { recipe, catalog: getCatalog(db) };
};

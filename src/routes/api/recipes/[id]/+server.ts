import { error } from '@sveltejs/kit';
import { publish } from '#lib/server/bus.ts';
import { forApi } from '#lib/server/auth/api.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { archiveRecipe } from '#lib/server/recipes/recipes.ts';
import { unpublishRecipe } from '#lib/server/sharing/public.ts';
import type { RequestHandler } from './$types';

/** "Recept verwijderen": archives (and stops sharing); meals made from it keep their history. */
export const DELETE: RequestHandler = ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	const { db, householdId, actor } = forApi(locals);
	archiveRecipe(db, actor, id);
	unpublishRecipe(getSystem(), db, actor, householdId, id);
	publish(householdId, { scope: 'list' });
	return new Response(null, { status: 204 });
};

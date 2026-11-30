import { error } from '@sveltejs/kit';
import { publish } from '#lib/server/bus.ts';
import { getDb } from '#lib/server/db/index.ts';
import { archiveRecipe } from '#lib/server/recipes/recipes.ts';
import type { RequestHandler } from './$types';

/** "Recept verwijderen": archives; meals made from it keep their history. */
export const DELETE: RequestHandler = ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	archiveRecipe(getDb(), { memberId: locals.session?.memberId ?? null }, id);
	publish({ scope: 'list' });
	return new Response(null, { status: 204 });
};

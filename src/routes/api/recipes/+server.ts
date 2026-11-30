import { error, json } from '@sveltejs/kit';
import { parseRecipeInput } from '#lib/recipes.ts';
import { publish } from '#lib/server/bus.ts';
import { getDb } from '#lib/server/db/index.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import { saveRecipe } from '#lib/server/recipes/recipes.ts';
import type { RequestHandler } from './$types';

/** Create or update a recipe (the editor sends the whole recipe). */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) error(415);
	const input = parseRecipeInput(await request.json().catch(() => null));
	if (typeof input === 'string') error(400, input);
	try {
		const id = saveRecipe(getDb(), { memberId: locals.session?.memberId ?? null }, input);
		publish({ scope: 'list' });
		return json({ id });
	} catch (e) {
		if (e instanceof MutationError) error(e.status, e.message);
		throw e;
	}
};

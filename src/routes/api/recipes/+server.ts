import { error, json } from '@sveltejs/kit';
import { parseRecipeInput } from '#lib/recipes.ts';
import { publish } from '#lib/server/bus.ts';
import { forApi } from '#lib/server/auth/api.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import { saveRecipe } from '#lib/server/recipes/recipes.ts';
import { publishRecipe, republishIfShared, unpublishRecipe } from '#lib/server/sharing/public.ts';
import type { RequestHandler } from './$types';

/** Create or update a recipe (the editor sends the whole recipe), and share it or stop sharing. */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) error(415);
	const input = parseRecipeInput(await request.json().catch(() => null));
	if (typeof input === 'string') error(400, input);
	try {
		const { db, householdId, actor } = forApi(locals);
		const id = saveRecipe(db, actor, input);
		const system = getSystem();
		if (input.share === null) unpublishRecipe(system, db, actor, householdId, id);
		else if (input.share) publishRecipe(system, db, actor, householdId, id, input.share.author);
		else republishIfShared(system, db, actor, householdId, id);
		publish(householdId, { scope: 'list' });
		return json({ id });
	} catch (e) {
		if (e instanceof MutationError) error(e.status, e.message);
		throw e;
	}
};

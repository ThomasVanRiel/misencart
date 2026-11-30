import { error, json } from '@sveltejs/kit';
import { publish } from '#lib/server/bus.ts';
import { forApi } from '#lib/server/auth/api.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import { linkPublic } from '#lib/server/sharing/public.ts';
import type { RequestHandler } from './$types';

/** "Toevoegen aan mijn recepten": link a shared recipe; answers with the family's recipe id. */
export const POST: RequestHandler = ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	try {
		const { db, householdId, actor } = forApi(locals);
		const recipeId = linkPublic(getSystem(), db, actor, householdId, id);
		publish(householdId, { scope: 'list' });
		return json({ recipeId });
	} catch (e) {
		if (e instanceof MutationError) error(e.status, e.message);
		throw e;
	}
};

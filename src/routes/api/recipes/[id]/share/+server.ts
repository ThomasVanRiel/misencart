import { error } from '@sveltejs/kit';
import { publish } from '#lib/server/bus.ts';
import { forApi } from '#lib/server/auth/api.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import { publishRecipe, shareState, unpublishRecipe } from '#lib/server/sharing/public.ts';
import type { RequestHandler } from './$types';

function recipeId(raw: string): number {
	const id = Number(raw);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	return id;
}

/**
 * "Share with everyone" from the recipe screen, without the editor: `{ author }` is the name
 * on the recipe (null for none). Sharing again keeps the contents current.
 */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	const id = recipeId(params.id);
	const body = (await request.json().catch(() => null)) as { author?: unknown } | null;
	const author = typeof body?.author === 'string' && body.author.trim() ? body.author.trim() : null;
	const { db, householdId, actor } = forApi(locals);
	const system = getSystem();
	try {
		publishRecipe(system, db, actor, householdId, id, author);
	} catch (e) {
		if (e instanceof MutationError) error(e.status, e.message);
		throw e;
	}
	publish(householdId, { scope: 'list' });
	const share = shareState(system, householdId, id);
	return Response.json({ slug: share?.slug ?? null });
};

/** "Stop sharing": families that linked it keep their own copy. */
export const DELETE: RequestHandler = ({ params, locals }) => {
	const id = recipeId(params.id);
	const { db, householdId, actor } = forApi(locals);
	unpublishRecipe(getSystem(), db, actor, householdId, id);
	publish(householdId, { scope: 'list' });
	return new Response(null, { status: 204 });
};

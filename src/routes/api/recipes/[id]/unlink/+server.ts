import { error } from '@sveltejs/kit';
import { publish } from '#lib/server/bus.ts';
import { forApi } from '#lib/server/auth/api.ts';
import { unlinkRecipe } from '#lib/server/sharing/public.ts';
import type { RequestHandler } from './$types';

/** "Eigen kopie maken": a linked recipe stops following the shared one and becomes editable. */
export const POST: RequestHandler = ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	const { db, householdId, actor } = forApi(locals);
	db.transaction((tx) => unlinkRecipe(tx, actor, id));
	publish(householdId, { scope: 'list' });
	return new Response(null, { status: 204 });
};

import { error } from '@sveltejs/kit';
import { removeCard } from '#lib/server/cards/cards.ts';
import { forApi } from '#lib/server/auth/api.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	const { db, actor } = forApi(locals);
	removeCard(db, actor, id);
	return new Response(null, { status: 204 });
};

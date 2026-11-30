import { error } from '@sveltejs/kit';
import { removeCard } from '#lib/server/cards/cards.ts';
import { getDb } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = ({ params, locals }) => {
	const id = Number(params.id);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	removeCard(getDb(), { memberId: locals.session?.memberId ?? null }, id);
	return new Response(null, { status: 204 });
};

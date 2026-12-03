import { error, json } from '@sveltejs/kit';
import { parseCardInput } from '#lib/cards.ts';
import { listCards, saveCard } from '#lib/server/cards/cards.ts';
import { forApi } from '#lib/server/auth/api.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) error(415);
	const input = parseCardInput(await request.json().catch(() => null));
	if (typeof input === 'string') error(400, input);
	try {
		const { db, actor } = forApi(locals);
		return json({ id: saveCard(db, actor, input) });
	} catch (e) {
		if (e instanceof MutationError) error(e.status, e.message);
		throw e;
	}
};

/** Card names and shops, without codes (shop mode suggests a shop name from a single card). */
export const GET: RequestHandler = ({ locals }) => {
	const { db } = forApi(locals);
	return json(listCards(db).map(({ name, shopId }) => ({ name, shopId })));
};

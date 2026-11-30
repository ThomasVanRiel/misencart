import { error, json } from '@sveltejs/kit';
import { parseCardInput } from '#lib/cards.ts';
import { saveCard } from '#lib/server/cards/cards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) error(415);
	const input = parseCardInput(await request.json().catch(() => null));
	if (typeof input === 'string') error(400, input);
	try {
		return json({ id: saveCard(getDb(), { memberId: locals.session?.memberId ?? null }, input) });
	} catch (e) {
		if (e instanceof MutationError) error(e.status, e.message);
		throw e;
	}
};

import { requireMember } from '#lib/server/auth/guard.ts';
import { listCards } from '#lib/server/cards/cards.ts';
import { getDb } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, depends }) => {
	requireMember(locals.session);
	depends('app:cards');
	return { cards: listCards(getDb()) };
};

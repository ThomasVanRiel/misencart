import { requireMember } from '#lib/server/auth/guard.ts';
import { listCards } from '#lib/server/cards/cards.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, depends }) => {
	const { db } = requireMember(locals);
	depends('app:cards');
	return { cards: listCards(db) };
};

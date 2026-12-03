import { eq } from 'drizzle-orm';
import { requireMember } from '#lib/server/auth/guard.ts';
import { listCards } from '#lib/server/cards/cards.ts';
import { trips } from '#lib/server/db/schema.ts';
import { listShops } from '#lib/server/shops/shops.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, depends, url }) => {
	const { db } = requireMember(locals);
	depends('app:cards');
	// after "Klaar met winkelen": the trip, so a card or "Was je in …?" can correct its shop
	const tripId = Number(url.searchParams.get('rit'));
	const trip =
		Number.isSafeInteger(tripId) && tripId > 0
			? db
					.select({ id: trips.id, listId: trips.listId, shopId: trips.shopId })
					.from(trips)
					.where(eq(trips.id, tripId))
					.get()
			: undefined;
	return { cards: listCards(db), shops: listShops(db), trip: trip ?? null };
};

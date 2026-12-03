import { asc, eq, sql } from 'drizzle-orm';
import type { Card, CardInput } from '../../cards';
import type { Db } from '../db/client';
import { loyaltyCards, shops } from '../db/schema';
import { logEvent, MutationError, type Actor } from '../list/mutations';

export function listCards(db: Db): Card[] {
	return db
		.select({
			id: loyaltyCards.id,
			name: loyaltyCards.name,
			code: loyaltyCards.code,
			format: loyaltyCards.format,
			shopId: loyaltyCards.shopId
		})
		.from(loyaltyCards)
		.orderBy(asc(loyaltyCards.position), asc(loyaltyCards.id))
		.all();
}

export function saveCard(db: Db, actor: Actor, input: CardInput): number {
	return db.transaction((tx) => {
		if (input.shopId) {
			const shop = tx.select().from(shops).where(eq(shops.id, input.shopId)).get();
			if (!shop || shop.archivedAt) throw new MutationError(404, 'shop not found');
		}
		let id = input.id;
		if (id) {
			const changed = tx
				.update(loyaltyCards)
				.set({
					name: input.name,
					code: input.code,
					format: input.format,
					...(input.shopId !== undefined && { shopId: input.shopId })
				})
				.where(eq(loyaltyCards.id, id))
				.run().changes;
			if (!changed) throw new MutationError(404, 'card not found');
		} else {
			const pos = tx
				.select({ p: sql<number | null>`max(${loyaltyCards.position})` })
				.from(loyaltyCards)
				.get();
			id = tx
				.insert(loyaltyCards)
				.values({
					name: input.name,
					code: input.code,
					format: input.format,
					shopId: input.shopId ?? null,
					position: (pos?.p ?? -1) + 1
				})
				.returning({ id: loyaltyCards.id })
				.get().id;
		}
		// the code itself stays out of the event log
		logEvent(tx, actor, 'card_saved', {
			payload: { cardId: id, name: input.name, format: input.format, shopId: input.shopId }
		});
		return id;
	});
}

export function removeCard(db: Db, actor: Actor, id: number): void {
	db.transaction((tx) => {
		if (tx.delete(loyaltyCards).where(eq(loyaltyCards.id, id)).run().changes) {
			logEvent(tx, actor, 'card_removed', { payload: { cardId: id } });
		}
	});
}

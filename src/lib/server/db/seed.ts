import { COLD_START_STAPLES } from '../learning/config';
import { normalizeName } from '../../normalize';
import type { Db } from './client';
import { eq, isNull } from 'drizzle-orm';
import { items, lists, shops, type ListKind } from './schema';
import { seedCategories } from '../categories/categories';

const LISTS: { kind: ListKind; name: string }[] = [
	{ kind: 'weekly', name: 'Wekelijks' },
	{ kind: 'bulk', name: 'Grote inkoop' }
];

/**
 * Idempotent: always ensures both lists (each with its own unnamed shop) exist; adds the staple products only on a fresh
 * database (no items yet), so archived or renamed staples don't come back. Same for the default
 * categories.
 */
export function seed(db: Db): { listsAdded: number; itemsAdded: number; categoriesAdded: number } {
	return db.transaction((tx) => {
		const listsAdded = tx.insert(lists).values(LISTS).onConflictDoNothing().run().changes;
		// each list starts in its own unnamed shop
		for (const list of tx.select().from(lists).where(isNull(lists.shopId)).all()) {
			const shop = tx.insert(shops).values({ homeListId: list.id }).returning().get();
			tx.update(lists).set({ shopId: shop.id }).where(eq(lists.id, list.id)).run();
		}

		let itemsAdded = 0;
		if (!tx.select({ id: items.id }).from(items).limit(1).get()) {
			itemsAdded = tx
				.insert(items)
				.values(COLD_START_STAPLES.map((name) => ({ name, normalizedName: normalizeName(name) })))
				.run().changes;
		}
		// the default categories, once: a family that removed them all doesn't get them back
		const categoriesAdded = seedCategories(tx);
		return { listsAdded, itemsAdded, categoriesAdded };
	});
}

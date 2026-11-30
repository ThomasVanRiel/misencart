import { COLD_START_STAPLES } from '../learning/config';
import { normalizeName } from '../../normalize';
import type { Db } from './client';
import { items, lists, type ListKind } from './schema';

const LISTS: { kind: ListKind; name: string }[] = [
	{ kind: 'weekly', name: 'Wekelijks' },
	{ kind: 'bulk', name: 'Grote inkoop' }
];

/**
 * Idempotent: always ensures both lists exist; adds the staple products only on a fresh
 * database (no items yet), so archived or renamed staples don't come back.
 */
export function seed(db: Db): { listsAdded: number; itemsAdded: number } {
	return db.transaction((tx) => {
		const listsAdded = tx.insert(lists).values(LISTS).onConflictDoNothing().run().changes;

		let itemsAdded = 0;
		if (!tx.select({ id: items.id }).from(items).limit(1).get()) {
			itemsAdded = tx
				.insert(items)
				.values(COLD_START_STAPLES.map((name) => ({ name, normalizedName: normalizeName(name) })))
				.run().changes;
		}
		return { listsAdded, itemsAdded };
	});
}

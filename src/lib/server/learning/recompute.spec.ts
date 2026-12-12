import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { migrateDb, openDb } from '../db/client';
import { itemAliases, items, lists } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation } from '../list/mutations';
import { recompute } from './recompute';

describe('recompute', () => {
	it('rebuilds search aliases from events and keeps user aliases', () => {
		const db = openDb(':memory:');
		migrateDb(db);
		seed(db, 'nl');
		const listId = db.select().from(lists).all()[0].id;
		const zout = db.select().from(items).where(eq(items.name, 'Zout')).get()!;
		db.insert(itemAliases)
			.values({ itemId: zout.id, alias: 'salt', normalizedAlias: 'salt', source: 'user' })
			.run();
		for (const id of ['recompute-1', 'recompute-2']) {
			applyMutation(
				db,
				{ memberId: null },
				{
					id,
					type: 'add',
					listId,
					item: { id: zout.id },
					qty: [],
					search: { query: 'zuot', kind: 'typo' }
				}
			);
		}
		const aliases = () =>
			db
				.select({ alias: itemAliases.alias, source: itemAliases.source })
				.from(itemAliases)
				.orderBy(itemAliases.alias)
				.all();
		const before = aliases();
		expect(before).toEqual([
			{ alias: 'salt', source: 'user' },
			{ alias: 'zuot', source: 'search' }
		]);

		// Derived rows can be dropped and rebuilt identically.
		db.delete(itemAliases).where(eq(itemAliases.source, 'search')).run();
		expect(recompute(db)).toMatchObject({ searchAliases: 1 });
		expect(aliases()).toEqual(before);
		expect(recompute(db)).toMatchObject({ searchAliases: 1 });
		expect(aliases()).toEqual(before);
	});
});

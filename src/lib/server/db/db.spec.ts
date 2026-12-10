import { CATEGORY_DEFAULTS } from '../learning/categories';
import { describe, expect, it } from 'vitest';
import { migrateDb, openDb } from './client';
import { items, lists } from './schema';
import { seed } from './seed';
import { COLD_START_STAPLES } from '../learning/config';
import { eq } from 'drizzle-orm';

function freshDb() {
	const db = openDb(':memory:');
	migrateDb(db);
	return db;
}

describe('seed', () => {
	it('creates the two lists and the staple products', () => {
		const db = freshDb();
		const result = seed(db);

		expect(result).toEqual({
			listsAdded: 2,
			itemsAdded: COLD_START_STAPLES.length,
			categoriesAdded: CATEGORY_DEFAULTS.length
		});
		expect(
			db
				.select({ kind: lists.kind })
				.from(lists)
				.all()
				.map((l) => l.kind)
				.sort()
		).toEqual(['bulk', 'weekly']);
		const zout = db.select().from(items).where(eq(items.normalizedName, 'zout')).get();
		expect(zout?.name).toBe('Zout');
		expect(zout?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
	});

	it('is idempotent', () => {
		const db = freshDb();
		seed(db);
		expect(seed(db)).toEqual({ listsAdded: 0, itemsAdded: 0, categoriesAdded: 0 });
		expect(db.select().from(lists).all()).toHaveLength(2);
	});

	it('does not re-add staples once the household has products', () => {
		const db = freshDb();
		seed(db);
		db.update(items)
			.set({ archivedAt: new Date().toISOString() })
			.where(eq(items.name, 'Komijn'))
			.run();
		seed(db);
		const komijn = db.select().from(items).where(eq(items.normalizedName, 'komijn')).all();
		expect(komijn).toHaveLength(1);
		expect(komijn[0].archivedAt).not.toBeNull();
	});
});

describe('items', () => {
	it('rejects two active products with the same normalized name', () => {
		const db = freshDb();
		db.insert(items).values({ name: 'Uien', normalizedName: 'uien' }).run();
		expect(() => db.insert(items).values({ name: 'uien', normalizedName: 'uien' }).run()).toThrow(
			/UNIQUE/
		);
	});

	it('allows re-creating a product after archiving it', () => {
		const db = freshDb();
		db.insert(items)
			.values({ name: 'Uien', normalizedName: 'uien', archivedAt: '2026-01-01T00:00:00.000Z' })
			.run();
		expect(db.insert(items).values({ name: 'Uien', normalizedName: 'uien' }).run().changes).toBe(1);
	});
});

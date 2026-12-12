import { readFileSync } from 'node:fs';
import { CATEGORY_DEFAULTS } from '../learning/categories';
import { describe, expect, it } from 'vitest';
import { migrateDb, openDb } from './client';
import { familyLanguage, setFamilyLanguage, writeFamilyLanguage } from './language';
import { categories, events, items, lists, members } from './schema';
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
		const result = seed(db, 'nl');

		expect(result).toEqual({
			listsAdded: 2,
			itemsAdded: COLD_START_STAPLES.nl.length,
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
		seed(db, 'nl');
		expect(seed(db, 'nl')).toEqual({ listsAdded: 0, itemsAdded: 0, categoriesAdded: 0 });
		expect(db.select().from(lists).all()).toHaveLength(2);
	});

	it('does not re-add staples once the household has products', () => {
		const db = freshDb();
		seed(db, 'nl');
		db.update(items)
			.set({ archivedAt: new Date().toISOString() })
			.where(eq(items.name, 'Komijn'))
			.run();
		seed(db, 'nl');
		const komijn = db.select().from(items).where(eq(items.normalizedName, 'komijn')).all();
		expect(komijn).toHaveLength(1);
		expect(komijn[0].archivedAt).not.toBeNull();
	});

	it('starts a family in its language, and keeps the language it has', () => {
		const db = freshDb();
		seed(db, 'en');
		expect(familyLanguage(db)).toBe('en');
		const names = db
			.select({ name: items.name })
			.from(items)
			.all()
			.map((i) => i.name);
		expect(names).toContain('Salt');
		expect(names).not.toContain('Zout');
		expect(db.select({ name: categories.name }).from(categories).all()[0].name).toBe('Fruit & veg');
		seed(db, 'fr');
		expect(familyLanguage(db)).toBe('en');
		writeFamilyLanguage(db, 'fr');
		expect(familyLanguage(db)).toBe('fr');
	});

	it('logs a change of the family language, and nothing when it stays the same', () => {
		const db = freshDb();
		seed(db, 'nl');
		const lies = db.insert(members).values({ name: 'Lies' }).returning().get().id;
		setFamilyLanguage(db, { memberId: lies }, 'nl');
		setFamilyLanguage(db, { memberId: lies }, 'en');
		expect(familyLanguage(db)).toBe('en');
		const logged = db.select().from(events).all();
		expect(logged.map((e) => [e.type, e.payload])).toEqual([
			['family_language_set', { from: 'nl', to: 'en' }]
		]);
	});

	it('marks families from before the family language as Dutch (migration 0019)', () => {
		const db = freshDb();
		expect(familyLanguage(db)).toBe('en'); // a new database: the seed decides
		db.insert(members).values({ name: 'Lies' }).run();
		db.$client.exec(readFileSync('drizzle/0019_family_language.sql', 'utf8'));
		expect(familyLanguage(db)).toBe('nl');
		seed(db, 'en');
		expect(familyLanguage(db)).toBe('nl');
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

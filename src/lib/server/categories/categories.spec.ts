import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AddResult, Mutation, MutationResult } from '../../mutations';
import { migrateDb, openDb, type Db } from '../db/client';
import { categories, events, items, lists } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation } from '../list/mutations';
import { getListView } from '../list/queries';
import { listProducts } from '../products/products';
import { findCategory, itemCategories, listCategories, setItemCategory } from './categories';

let db: Db;
let weekly: number;
let n = 0;
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const run = (m: DistributiveOmit<Mutation, 'id'>): MutationResult =>
	applyMutation(db, { memberId: null }, { id: `category-test-${++n}`, ...m });
const add = (name: string) =>
	(run({ type: 'add', listId: weekly, item: { name }, qty: [] }) as AddResult).itemId;
const cat = (name: string) => findCategory(db, name)!.id;
const categoryOf = (itemId: number) => itemCategories(db).get(itemId)!;
const agent = (itemId: number, categoryId: number | null, confirmed = false) =>
	db.transaction((tx) =>
		setItemCategory(tx, { memberId: null, tokenId: 1 }, itemId, categoryId, 'agent', confirmed)
	);

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	weekly = db.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
});

describe('defaults', () => {
	it('seeds the default categories once', () => {
		expect(listCategories(db).map((c) => c.name)).toContain('Zuivel');
		const count = listCategories(db).length;
		run({ type: 'remove_category', categoryId: cat('Zuivel') });
		seed(db, 'nl');
		expect(listCategories(db)).toHaveLength(count - 1);
	});

	it('puts a new product in a category by its name, without storing it', () => {
		const melk = add('Melk');
		expect(categoryOf(melk)).toEqual({ categoryId: cat('Zuivel'), source: null });
		expect(db.select().from(items).where(eq(items.id, melk)).get()!.categoryId).toBeNull();
		expect(getListView(db).entries[0].categoryId).toBe(cat('Zuivel'));
	});

	it('keeps automatic products in a renamed default', () => {
		const melk = add('Melk');
		run({ type: 'rename_category', categoryId: cat('Zuivel'), name: 'melk & kaas' });
		expect(categoryOf(melk).categoryId).toBe(cat('Melk & kaas'));
	});
});

describe('a member picks', () => {
	it('sets, changes and clears a category, logging each', () => {
		const karnemelk = add('Karnemelk');
		run({ type: 'set_item_category', itemId: karnemelk, categoryId: cat('Bakspullen') });
		expect(categoryOf(karnemelk)).toEqual({ categoryId: cat('Bakspullen'), source: 'user' });
		run({ type: 'set_item_category', itemId: karnemelk, categoryId: null });
		expect(categoryOf(karnemelk)).toEqual({ categoryId: null, source: 'user' });
		const logged = db.select().from(events).where(eq(events.type, 'item_category_set')).all();
		expect(logged.map((e) => e.payload)).toEqual([
			{ categoryId: cat('Bakspullen'), previous: cat('Zuivel'), source: 'user' },
			{ categoryId: null, previous: cat('Bakspullen'), source: 'user' }
		]);
	});

	it('creates a category and puts the product in it', () => {
		const koekjes = add('Koekjes');
		const result = run({ type: 'create_category', name: 'snoep', itemId: koekjes });
		expect(result).toEqual({ categoryId: cat('Snoep') });
		expect(categoryOf(koekjes).categoryId).toBe(cat('Snoep'));
		expect(() => run({ type: 'create_category', name: 'SNOEP' })).toThrow(/taken/);
	});

	it('gives a new category the least used colour', () => {
		const free = findCategory(db, 'Drank')!.hue;
		run({ type: 'remove_category', categoryId: cat('Drank') });
		run({ type: 'create_category', name: 'Snoep' });
		expect(findCategory(db, 'Snoep')!.hue).toBe(free);
	});

	it('removing a category sends its products back to automatic', () => {
		const karnemelk = add('Karnemelk');
		run({ type: 'set_item_category', itemId: karnemelk, categoryId: cat('Bakspullen') });
		run({ type: 'remove_category', categoryId: cat('Bakspullen') });
		expect(categoryOf(karnemelk)).toEqual({ categoryId: cat('Zuivel'), source: null });
		expect(
			db
				.select()
				.from(categories)
				.all()
				.find((c) => c.name === 'Bakspullen')!.archivedAt
		).not.toBeNull();
	});
});

describe('an assistant picks', () => {
	it('overrides the name and its own earlier picks', () => {
		const tofu = add('Tofu');
		expect(agent(tofu, cat('Vlees & vis'))).toBe('set');
		expect(agent(tofu, cat('Zuivel'))).toBe('set');
		expect(categoryOf(tofu)).toEqual({ categoryId: cat('Zuivel'), source: 'agent' });
		expect(agent(tofu, cat('Zuivel'))).toBe('unchanged');
	});

	it("doesn't change a member's pick unless confirmed, then it counts as the member's", () => {
		const karnemelk = add('Karnemelk');
		run({ type: 'set_item_category', itemId: karnemelk, categoryId: cat('Bakspullen') });
		expect(agent(karnemelk, cat('Zuivel'))).toBe('conflict');
		expect(agent(karnemelk, cat('Bakspullen'))).toBe('unchanged');
		expect(categoryOf(karnemelk).categoryId).toBe(cat('Bakspullen'));
		expect(agent(karnemelk, cat('Zuivel'), true)).toBe('set');
		expect(categoryOf(karnemelk)).toEqual({ categoryId: cat('Zuivel'), source: 'user' });
	});

	it('a member can always change an assistant pick', () => {
		const tofu = add('Tofu');
		agent(tofu, cat('Zuivel'));
		run({ type: 'set_item_category', itemId: tofu, categoryId: cat('Vlees & vis') });
		expect(categoryOf(tofu).source).toBe('user');
	});
});

describe('merging products', () => {
	it("takes the duplicate's pick when the kept product has none", () => {
		const a = add('Karnemelk');
		const b = add('Karnemelk vol');
		run({ type: 'set_item_category', itemId: b, categoryId: cat('Bakspullen') });
		run({ type: 'merge_items', fromId: b, intoId: a });
		expect(listProducts(db).find((p) => p.id === a)!.categoryId).toBe(cat('Bakspullen'));
	});
});

describe('missing categories on the list', () => {
	it('names a usually bought category once nothing on the list is in it', () => {
		const shopFor = (names: string[]) => {
			const { tripId } = run({ type: 'start_trip', listId: weekly }) as { tripId: number };
			for (const name of names) {
				const { entryId } = run({
					type: 'add',
					listId: weekly,
					item: { name },
					qty: []
				}) as AddResult;
				run({ type: 'tick', entryId, tripId });
			}
			run({ type: 'end_trip', tripId });
		};
		for (let i = 0; i < 3; i++) shopFor(['Melk', 'Brood', 'Uien', 'Wc-papier']);
		add('Uien');
		expect(getListView(db).missingCategories[weekly]).toEqual([
			cat('Brood'),
			cat('Zuivel'),
			cat('Huishouden')
		]);
		add('Yoghurt');
		expect(getListView(db).missingCategories[weekly]).toEqual([cat('Brood'), cat('Huishouden')]);
	});
});

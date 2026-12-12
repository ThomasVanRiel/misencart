import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AddResult, Mutation } from '../../mutations';
import { createIndex } from '../../search';
import { migrateDb, openDb, type Db } from '../db/client';
import { items, lists, recipeIngredients } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation, MutationError } from '../list/mutations';
import { getListView } from '../list/queries';
import { recomputeOrder } from '../list/trips';
import { saveRecipe } from '../recipes/recipes';
import { listProducts, walkingOrder } from './products';

let db: Db;
let weekly: number;
let n = 0;
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const run = (m: DistributiveOmit<Mutation, 'id'>) =>
	applyMutation(db, { memberId: null }, { id: `product-test-${++n}`, ...m });
const add = (name: string, value?: number) =>
	run({
		type: 'add',
		listId: weekly,
		item: { name },
		qty: value ? [{ value, unit: null }] : []
	}) as AddResult;
const product = (name: string) => listProducts(db).find((p) => p.name === name);
const id = (name: string) => db.select().from(items).where(eq(items.name, name)).get()!.id;

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	weekly = db.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
});

describe('rename', () => {
	it('renames and keeps the old name as an alias', () => {
		add('Tomaaten');
		run({ type: 'rename_item', itemId: id('Tomaaten'), name: 'tomaten' });
		expect(product('Tomaten')?.aliases.map((a) => a.alias)).toEqual(['tomaaten']);
		const index = createIndex(getListView(db).catalog);
		expect(index.exact('tomaaten')?.name).toBe('Tomaten');
	});

	it('refuses a name another product has', () => {
		add('Kaas');
		expect(() => run({ type: 'rename_item', itemId: id('Kaas'), name: 'zout' })).toThrow(
			MutationError
		);
	});
});

describe('aliases', () => {
	it('adds and removes, refusing names of other products', () => {
		add('Uien');
		run({ type: 'add_alias', itemId: id('Uien'), alias: 'onions' });
		expect(() => run({ type: 'add_alias', itemId: id('Uien'), alias: 'Zout' })).toThrow(/taken/);
		const alias = product('Uien')!.aliases[0];
		run({ type: 'remove_alias', aliasId: alias.id });
		expect(product('Uien')?.aliases).toEqual([]);
	});
});

describe('merge', () => {
	it('moves everything to the kept product and archives the duplicate', () => {
		const dup = add('Tomaaten', 2);
		add('Tomaten', 3);
		run({ type: 'add_alias', itemId: id('Tomaaten'), alias: 'tomatoes' });
		const recipe = saveRecipe(
			db,
			{ memberId: null },
			{
				name: 'Saus',
				servings: 2,
				instructions: null,
				ingredients: [
					{ item: { name: 'Tomaaten' }, qty: [{ value: 4, unit: null }], optional: false }
				]
			}
		);
		// a purchase in the duplicate's history
		run({ type: 'tick', entryId: dup.entryId });
		add('Tomaaten', 2);

		run({ type: 'merge_items', fromId: id('Tomaaten'), intoId: id('Tomaten') });

		const view = getListView(db);
		expect(view.entries.filter((e) => e.name.startsWith('Tomat'))).toEqual([
			expect.objectContaining({ name: 'Tomaten', qty: [{ value: 5, unit: null }] })
		]);
		expect(
			db.select().from(recipeIngredients).where(eq(recipeIngredients.recipeId, recipe)).all()
		).toEqual([expect.objectContaining({ itemId: id('Tomaten') })]);
		expect(product('Tomaaten')).toBeUndefined();
		expect(
			product('Tomaten')
				?.aliases.map((a) => a.alias)
				.sort()
		).toEqual(['tomaaten', 'tomatoes']);
		// history counts for the kept product: all three additions (two of them as Tomaaten)
		const tomaten = view.catalog.find((c) => c.name === 'Tomaten')!;
		expect(tomaten.freq).toBe(3);
	});

	it('keeps the kept product when a recipe has both', () => {
		add('Ui');
		add('Uien');
		const recipe = saveRecipe(
			db,
			{ memberId: null },
			{
				name: 'Soep',
				servings: 2,
				instructions: null,
				ingredients: [
					{ item: { name: 'Ui' }, qty: [], optional: false },
					{ item: { name: 'Uien' }, qty: [], optional: false }
				]
			}
		);
		run({ type: 'merge_items', fromId: id('Ui'), intoId: id('Uien') });
		expect(
			db.select().from(recipeIngredients).where(eq(recipeIngredients.recipeId, recipe)).all()
		).toHaveLength(1);
	});

	it('refuses merging a product into itself', () => {
		add('Kaas');
		expect(() => run({ type: 'merge_items', fromId: id('Kaas'), intoId: id('Kaas') })).toThrow();
	});
});

describe('archive', () => {
	it('removes unused products, not ones on the list or in a recipe', () => {
		const { entryId } = add('Kaas');
		expect(() => run({ type: 'archive_item', itemId: id('Kaas') })).toThrow(/on list/);
		run({ type: 'remove', entryId });
		saveRecipe(
			db,
			{ memberId: null },
			{
				name: 'Croque',
				servings: 2,
				instructions: null,
				ingredients: [{ item: { name: 'Kaas' }, qty: [], optional: false }]
			}
		);
		expect(() => run({ type: 'archive_item', itemId: id('Kaas') })).toThrow(/in recipe/);
		run({ type: 'archive_item', itemId: id('Zout') });
		expect(product('Zout')).toBeUndefined();
	});
});

describe('nudge walking order', () => {
	it('swaps with the neighbour, and a recompute keeps it', () => {
		const ids = ['Bananen', 'Uien', 'Kip'].map((name) => add(name).entryId);
		const trip = (run({ type: 'start_trip', listId: weekly }) as { tripId: number }).tripId;
		const base = Date.now() - 60 * 60_000;
		ids.forEach((entryId, i) =>
			run({ type: 'tick', entryId, tripId: trip, at: new Date(base + i * 120_000).toISOString() })
		);
		run({ type: 'end_trip', tripId: trip });
		const names = () =>
			walkingOrder(db, weekly).map(
				(o) => db.select().from(items).where(eq(items.id, o.itemId)).get()!.name
			);
		expect(names()).toEqual(['Bananen', 'Uien', 'Kip']);

		run({ type: 'nudge_order', itemId: id('Kip'), listId: weekly, direction: -1 });
		expect(names()).toEqual(['Bananen', 'Kip', 'Uien']);
		// first can't move earlier
		run({ type: 'nudge_order', itemId: id('Bananen'), listId: weekly, direction: -1 });
		expect(names()).toEqual(['Bananen', 'Kip', 'Uien']);

		recomputeOrder(db);
		expect(names()).toEqual(['Bananen', 'Kip', 'Uien']);
	});

	it('cannot nudge a product that has no place yet', () => {
		add('Graanrepen');
		expect(() =>
			run({ type: 'nudge_order', itemId: id('Graanrepen'), listId: weekly, direction: 1 })
		).toThrow(/not placed/);
	});
});

import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseMutation, type Mutation } from '../../mutations';
import { parseRecipeInput, type RecipeInput } from '../../recipes';
import { migrateDb, openDb, type Db } from '../db/client';
import { entrySources, events, items, lists, mealChecks, meals } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation } from '../list/mutations';
import { getListView } from '../list/queries';
import { countTitles, getCheckView, pendingCheckSummary, scaleQty } from './check';
import { archiveRecipe, getRecipe, listRecipes, saveRecipe } from './recipes';

let db: Db;
let weekly: number;
let n = 0;
const actor = { memberId: null };
const run = (m: Record<string, unknown>) =>
	applyMutation(db, actor, { id: `recipe-test-${++n}`, ...m } as Mutation);

const curry: RecipeInput = {
	name: 'kipcurry',
	servings: 4,
	instructions: 'Bak de kip.',
	ingredients: [
		{ item: { name: 'Kippendijen' }, qty: [{ value: 600, unit: 'g' }], optional: false },
		{ item: { name: 'Uien' }, qty: [{ value: 2, unit: null }], optional: false },
		{ item: { name: 'Rijst' }, qty: [{ value: 300, unit: 'g' }], optional: false },
		{ item: { name: 'Koriander' }, qty: [{ value: 1, unit: 'bosje' }], optional: true }
	]
};
const tacos: RecipeInput = {
	name: 'Tacos',
	servings: 4,
	instructions: null,
	ingredients: [
		{ item: { name: 'uien' }, qty: [{ value: 2, unit: null }], optional: false },
		{ item: { name: 'Tortillas' }, qty: [{ value: 8, unit: null }], optional: false }
	]
};

function plan(recipeId: number) {
	return (run({ type: 'plan_meal', recipeId }) as { mealId: number }).mealId;
}
const itemId = (name: string) => db.select().from(items).where(eq(items.name, name)).get()!.id;

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	weekly = db.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
});

describe('recipes', () => {
	it('saves a recipe, creating and reusing products', () => {
		const id = saveRecipe(db, actor, curry);
		const r = getRecipe(db, id)!;
		expect(r.name).toBe('Kipcurry');
		expect(r.ingredients.map((i) => [i.name, i.optional])).toEqual([
			['Kippendijen', false],
			['Uien', false],
			['Rijst', false], // seeded staple, reused
			['Koriander', true]
		]);
		expect(db.select().from(items).where(eq(items.normalizedName, 'rijst')).all()).toHaveLength(1);
	});

	it('updates in place and drops duplicate products', () => {
		const id = saveRecipe(db, actor, curry);
		saveRecipe(db, actor, {
			...curry,
			id,
			name: 'Curry',
			ingredients: [curry.ingredients[0], curry.ingredients[0], curry.ingredients[1]]
		});
		const r = getRecipe(db, id)!;
		expect(r.name).toBe('Curry');
		expect(r.ingredients.map((i) => i.name)).toEqual(['Kippendijen', 'Uien']);
	});

	it('keeps an optional icon pick, logged, and drops back to automatic with null', () => {
		const a = saveRecipe(db, actor, curry);
		expect(listRecipes(db)[0].icon).toBeNull();
		run({ type: 'set_recipe_icon', recipeId: a, icon: 'flame' });
		run({ type: 'set_recipe_icon', recipeId: a, icon: 'flame' }); // no change, no event
		expect(listRecipes(db)[0].icon).toBe('flame');
		expect(getRecipe(db, a)?.icon).toBe('flame');
		run({ type: 'set_recipe_icon', recipeId: a, icon: null });
		expect(listRecipes(db)[0].icon).toBeNull();
		const logged = db.select().from(events).where(eq(events.type, 'recipe_icon_set')).all();
		expect(logged.map((e) => e.payload)).toEqual([
			{ recipeId: a, icon: 'flame', from: null },
			{ recipeId: a, icon: null, from: 'flame' }
		]);
		// saving the recipe again keeps the pick
		run({ type: 'set_recipe_icon', recipeId: a, icon: 'soup' });
		saveRecipe(db, actor, { ...curry, id: a });
		expect(listRecipes(db)[0].icon).toBe('soup');
	});

	it('refuses unknown icons and recipes', () => {
		expect(() => run({ type: 'set_recipe_icon', recipeId: 999, icon: 'soup' })).toThrow();
		const raw = { id: 'abcdefgh', type: 'set_recipe_icon', recipeId: 1 };
		expect(parseMutation({ ...raw, icon: 'rocket' })).toBe('invalid icon');
		expect(parseMutation({ ...raw, icon: undefined })).toBe('invalid icon');
		expect(parseMutation({ ...raw, icon: null })).toEqual({ ...raw, icon: null });
		expect(parseMutation({ ...raw, icon: 'soup' })).toEqual({ ...raw, icon: 'soup' });
	});

	it('archives (history is kept) and lists active recipes with counts', () => {
		const a = saveRecipe(db, actor, curry);
		saveRecipe(db, actor, tacos);
		plan(a);
		expect(listRecipes(db).map((r) => [r.name, r.ingredientCount, r.freq])).toEqual([
			['Kipcurry', 4, 1],
			['Tacos', 2, 0]
		]);
		archiveRecipe(db, actor, a);
		expect(getRecipe(db, a)).toBeNull();
		expect(listRecipes(db).map((r) => r.name)).toEqual(['Tacos']);
		expect(db.select().from(events).where(eq(events.type, 'recipe_archived')).all()).toHaveLength(
			1
		);
	});

	it('validates editor input', () => {
		expect(parseRecipeInput({ ...curry })).toMatchObject({ name: 'kipcurry' });
		expect(parseRecipeInput({ ...curry, name: ' ' })).toBe('invalid name');
		expect(parseRecipeInput({ ...curry, servings: 0 })).toBe('invalid servings');
		expect(
			parseRecipeInput({ ...curry, ingredients: [{ item: {}, qty: [], optional: false }] })
		).toBe('invalid ingredient');
		expect(parseRecipeInput({ ...curry, instructions: '  ' })).toMatchObject({
			instructions: null
		});
	});
});

describe('check screen', () => {
	it('merges ingredients of several meals and suggests decisions', () => {
		plan(saveRecipe(db, actor, curry));
		plan(saveRecipe(db, actor, tacos));
		const view = getCheckView(db, weekly);
		expect(view.meals.map((m) => m.title)).toEqual(['Kipcurry', 'Tacos']);
		const line = (name: string) => view.lines.find((l) => l.name === name)!;
		expect(line('Uien')).toMatchObject({
			qty: [{ value: 4, unit: null }],
			meals: ['Kipcurry', 'Tacos'],
			decision: 'buy'
		});
		expect(line('Rijst')).toMatchObject({ decision: 'have', reason: { kind: 'staple' } });
		expect(line('Koriander')).toMatchObject({ decision: 'have', reason: { kind: 'optional' } });
		expect(line('Kippendijen').decision).toBe('buy');
	});

	it('shows products already on the list separately, with the amount on the list', () => {
		run({ type: 'add', listId: weekly, item: { name: 'Uien' }, qty: [{ value: 1, unit: null }] });
		const meal = plan(saveRecipe(db, actor, curry));
		const view = getCheckView(db, weekly);
		expect(view.lines.some((l) => l.name === 'Uien')).toBe(false);
		expect(view.onList).toEqual([
			{
				itemId: itemId('Uien'),
				name: 'Uien',
				qty: [{ value: 2, unit: null }],
				listQty: [{ value: 1, unit: null }],
				meals: ['Kipcurry'],
				mealIds: [meal]
			}
		]);
	});

	it('shares a product already on the list: meal linked, amount unchanged', () => {
		run({
			type: 'add',
			listId: weekly,
			item: { name: 'Bloemkool' },
			qty: [{ value: 1, unit: null }]
		});
		const soup = saveRecipe(db, actor, {
			name: 'Bloemkoolsoep',
			servings: 4,
			instructions: null,
			ingredients: [
				{ item: { name: 'Bloemkool' }, qty: [{ value: 1, unit: null }], optional: false }
			]
		});
		const meal = plan(soup);
		expect(
			run({
				type: 'check',
				listId: weekly,
				mealIds: [meal],
				decisions: [],
				share: [itemId('Bloemkool')]
			})
		).toEqual({ added: 0 });
		const entry = getListView(db).entries.find((e) => e.name === 'Bloemkool')!;
		expect(entry.qty).toEqual([{ value: 1, unit: null }]);
		expect(entry.meals).toEqual(['Bloemkoolsoep']);
		expect(getCheckView(db, weekly).meals).toEqual([]);
	});

	it('applies decisions: buys go on the list with meal sources, the meal is checked', () => {
		const meal = plan(saveRecipe(db, actor, curry));
		run({ type: 'add', listId: weekly, item: { name: 'Uien' }, qty: [{ value: 1, unit: null }] });
		const result = run({
			type: 'check',
			listId: weekly,
			mealIds: [meal],
			decisions: [
				{ itemId: itemId('Kippendijen'), decision: 'buy' },
				{ itemId: itemId('Rijst'), decision: 'buy' },
				{ itemId: itemId('Koriander'), decision: 'have' }
			]
		});
		expect(result).toEqual({ added: 3 });

		const entries = getListView(db).entries;
		expect(entries.map((e) => [e.name, e.qty, e.meals])).toEqual([
			['Uien', [{ value: 3, unit: null }], ['Kipcurry']],
			['Kippendijen', [{ value: 600, unit: 'g' }], ['Kipcurry']],
			['Rijst', [{ value: 300, unit: 'g' }], ['Kipcurry']]
		]);
		expect(db.select().from(mealChecks).all()).toHaveLength(4);
		expect(getCheckView(db, weekly).meals).toEqual([]);
		expect(pendingCheckSummary(db, weekly)).toBeNull();
		expect(db.select().from(entrySources).where(eq(entrySources.mealId, meal)).all()).toHaveLength(
			3
		);
	});

	it('is safe to apply twice (another phone checked meanwhile)', () => {
		const meal = plan(saveRecipe(db, actor, curry));
		run({ type: 'check', listId: weekly, mealIds: [meal], decisions: [] });
		expect(run({ type: 'check', listId: weekly, mealIds: [meal], decisions: [] })).toEqual({
			added: 0
		});
		expect(getListView(db).entries).toHaveLength(2);
	});

	it('only checks the meals asked for', () => {
		const a = plan(saveRecipe(db, actor, curry));
		plan(saveRecipe(db, actor, tacos));
		run({ type: 'check', listId: weekly, mealIds: [a], decisions: [] });
		expect(getCheckView(db, weekly).meals.map((m) => m.title)).toEqual(['Tacos']);
		expect(pendingCheckSummary(db, weekly)).toMatchObject({ items: 2 });
	});

	it('learns "Wellicht in huis" from decisions', () => {
		const id = saveRecipe(db, actor, tacos);
		const tortillas = itemId('Tortillas');
		for (let i = 0; i < 3; i++) {
			const meal = plan(id);
			expect(getCheckView(db, weekly).lines.find((l) => l.itemId === tortillas)?.decision).toBe(
				'buy'
			);
			run({
				type: 'check',
				listId: weekly,
				mealIds: [meal],
				decisions: [{ itemId: tortillas, decision: 'have' }]
			});
			// clear the list so "already on the list" doesn't hide lines
			for (const e of getListView(db).entries) run({ type: 'remove', entryId: e.id });
		}
		plan(id);
		expect(getCheckView(db, weekly).lines.find((l) => l.itemId === tortillas)).toMatchObject({
			decision: 'have',
			reason: { kind: 'skipped', have: 3, n: 3 }
		});
	});

	it('scales quantities by the meal multiplier', () => {
		const meal = plan(saveRecipe(db, actor, tacos));
		db.update(meals).set({ multiplier: 1.5 }).where(eq(meals.id, meal)).run();
		expect(getCheckView(db, weekly).lines.find((l) => l.name === 'Tortillas')?.qty).toEqual([
			{ value: 12, unit: null }
		]);
		expect(scaleQty([{ value: 1, unit: 'kg' }], 1 / 3)).toEqual([{ value: 0.33, unit: 'kg' }]);
	});

	it('rejects planning unknown or archived recipes', () => {
		const id = saveRecipe(db, actor, tacos);
		archiveRecipe(db, actor, id);
		expect(() => plan(id)).toThrow(/recipe not found/);
	});
});

describe('countTitles', () => {
	it('folds repeated meals', () => {
		expect(countTitles(['Tacos', 'Curry', 'Tacos'])).toEqual(['Tacos ×2', 'Curry']);
	});
});

describe('saving an imported recipe', () => {
	it('keeps the original text, logs confirmations and learns English names as aliases', () => {
		const id = saveRecipe(db, actor, {
			name: 'Tikka masala',
			servings: 4,
			instructions: null,
			originalText: 'Chicken tikka masala\n2 onions\n1 tsp salt',
			ingredients: [
				{ item: { name: 'Uien' }, qty: [{ value: 2, unit: null }], optional: false },
				{ item: { name: 'Zout' }, qty: [{ value: 1, unit: 'tl' }], optional: false }
			],
			imports: [
				{ index: 0, source: '2 onions', english: 'onions' },
				{ index: 1, source: '1 tsp salt', english: 'Zout' } // same as the name: no alias
			]
		});
		expect(getRecipe(db, id)?.originalText).toBe('Chicken tikka masala\n2 onions\n1 tsp salt');
		expect(db.select().from(events).where(eq(events.type, 'import_confirm')).all()).toHaveLength(2);
		const view = getListView(db).catalog;
		expect(view.find((c) => c.name === 'Uien')?.aliases).toEqual(['onions']);
		expect(view.find((c) => c.name === 'Zout')?.aliases).toEqual([]);
	});
});

describe('sub-recipes', () => {
	const bolognese: RecipeInput = {
		name: 'Bolognese',
		servings: 4,
		instructions: null,
		ingredients: [
			{ item: { name: 'Gehakt' }, qty: [{ value: 500, unit: 'g' }], optional: false },
			{ item: { name: 'Uien' }, qty: [{ value: 1, unit: null }], optional: false }
		]
	};
	const bechamel: RecipeInput = {
		name: 'Bechamel',
		servings: null,
		instructions: null,
		ingredients: [
			{ item: { name: 'Melk' }, qty: [{ value: 500, unit: 'ml' }], optional: false },
			{ item: { name: 'Boter' }, qty: [{ value: 50, unit: 'g' }], optional: false }
		]
	};
	const lasagne = (bolo: number, bech: number): RecipeInput => ({
		name: 'Lasagne',
		servings: 4,
		minutes: 90,
		instructions: null,
		ingredients: [
			{ recipe: { id: bolo }, multiplier: 1, optional: false },
			{ recipe: { id: bech }, multiplier: 0.5, optional: false },
			{ item: { name: 'Lasagnevellen' }, qty: [{ value: 250, unit: 'g' }], optional: false },
			{ item: { name: 'uien' }, qty: [{ value: 1, unit: null }], optional: false }
		]
	});

	it('saves sub-recipe lines in order and reads them back', () => {
		const bolo = saveRecipe(db, actor, bolognese);
		const bech = saveRecipe(db, actor, bechamel);
		const id = saveRecipe(db, actor, lasagne(bolo, bech));
		const r = getRecipe(db, id)!;
		expect(r.minutes).toBe(90);
		expect(r.components.map((c) => [c.name, c.multiplier, c.position])).toEqual([
			['Bolognese', 1, 0],
			['Bechamel', 0.5, 1]
		]);
		expect(r.ingredients.map((i) => [i.name, i.position])).toEqual([
			['Lasagnevellen', 2],
			['Uien', 3]
		]);
		// products, sub-recipes expanded: gehakt, uien, melk, boter, lasagnevellen
		expect(listRecipes(db).find((s) => s.id === id)!.ingredientCount).toBe(5);
	});

	it('the check screen expands, scales and merges sub-recipes', () => {
		const bolo = saveRecipe(db, actor, bolognese);
		const bech = saveRecipe(db, actor, bechamel);
		const id = saveRecipe(db, actor, lasagne(bolo, bech));
		plan(id);
		const view = getCheckView(db, weekly);
		const qty = Object.fromEntries(view.lines.map((l) => [l.name, l.qty]));
		expect(qty).toEqual({
			Gehakt: [{ value: 500, unit: 'g' }],
			Uien: [{ value: 2, unit: null }],
			Melk: [{ value: 250, unit: 'ml' }],
			Boter: [{ value: 25, unit: 'g' }],
			Lasagnevellen: [{ value: 250, unit: 'g' }]
		});
	});

	it('changing a sub-recipe updates the recipes that use it', () => {
		const bolo = saveRecipe(db, actor, bolognese);
		const bech = saveRecipe(db, actor, bechamel);
		const id = saveRecipe(db, actor, lasagne(bolo, bech));
		saveRecipe(db, actor, {
			...bolognese,
			id: bolo,
			ingredients: [
				...bolognese.ingredients,
				{ item: { name: 'Tomatenpassata' }, qty: [{ value: 1, unit: 'pot' }], optional: false }
			]
		});
		plan(id);
		expect(getCheckView(db, weekly).lines.map((l) => l.name)).toContain('Tomatenpassata');
	});

	it('refuses a recipe that contains itself', () => {
		const bolo = saveRecipe(db, actor, bolognese);
		const bech = saveRecipe(db, actor, bechamel);
		const id = saveRecipe(db, actor, lasagne(bolo, bech));
		expect(() =>
			saveRecipe(db, actor, {
				...bolognese,
				id: bolo,
				ingredients: [{ recipe: { id }, multiplier: 1, optional: false }]
			})
		).toThrow(/loop/);
		expect(() =>
			saveRecipe(db, actor, {
				...bolognese,
				id: bolo,
				ingredients: [{ recipe: { id: bolo }, multiplier: 1, optional: false }]
			})
		).toThrow(/loop/);
	});

	it('parses sub-recipe lines, minutes and sharing', () => {
		const parsed = parseRecipeInput({
			name: 'Lasagne',
			servings: 4,
			minutes: 90,
			instructions: null,
			share: { author: ' Lies ' },
			ingredients: [{ recipe: { id: 3 }, multiplier: 0.5, optional: false }]
		});
		expect(parsed).toMatchObject({
			minutes: 90,
			share: { author: 'Lies' },
			ingredients: [{ recipe: { id: 3 }, multiplier: 0.5, optional: false }]
		});
		expect(
			parseRecipeInput({
				name: 'x',
				servings: null,
				instructions: null,
				ingredients: [{ recipe: { id: 3 }, multiplier: 0, optional: false }]
			})
		).toBe('invalid sub-recipe');
		expect(
			parseRecipeInput({
				name: 'x',
				servings: null,
				instructions: null,
				minutes: -5,
				ingredients: []
			})
		).toBe('invalid minutes');
	});
});

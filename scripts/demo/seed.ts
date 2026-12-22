// A demo server: two families with eight weeks of made-up history, so the screenshots show what
// the app has learned (walking order, "probably at home", regulars, suggestions).
// Everything goes through the same server functions the app uses; only the clock is faked.
// Usage: npm run demo, then DATA_DIR=test-results/demo-data npm run dev
// Always writes to its own folder (wiped first), never to $DATA_DIR.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { and, eq } from 'drizzle-orm';
import type { Mutation } from '../../src/lib/mutations';
import type { Qty } from '../../src/lib/quantity';
import type { IngredientInput } from '../../src/lib/recipes';
import { addDays, mondayOf, toIsoDate, type IsoDate } from '../../src/lib/week';
import { findOrCreateMember } from '../../src/lib/server/auth/members';
import { hashPin } from '../../src/lib/server/auth/pin';
import { setPinHash } from '../../src/lib/server/auth/sessions';
import { createToken } from '../../src/lib/server/auth/tokens';
import { saveCard } from '../../src/lib/server/cards/cards';
import type { Db } from '../../src/lib/server/db/client';
import { listEntries, lists } from '../../src/lib/server/db/schema';
import { recompute } from '../../src/lib/server/learning/recompute';
import { applyMutation, type Actor } from '../../src/lib/server/list/mutations';
import { getCheckView } from '../../src/lib/server/recipes/check';
import { saveRecipe } from '../../src/lib/server/recipes/recipes';
import { setRecipeStructure } from '../../src/lib/server/recipes/structure';
import { publishRecipe } from '../../src/lib/server/sharing/public';
import { setAdminHash } from '../../src/lib/server/system/admin';
import {
	createHousehold,
	householdDb,
	openSystemDb,
	SYSTEM_DB
} from '../../src/lib/server/system/households';

import { DEMO, DEMO_DIR as dataDir } from './demo';

// ---------------------------------------------------------------- fake clock

const RealDate = Date;
let offset = 0;
class FakeDate extends RealDate {
	constructor(...args: unknown[]) {
		if (args.length === 0) super(RealDate.now() + offset);
		// @ts-expect-error forwarding Date's overloads
		else super(...args);
	}
	static now() {
		return RealDate.now() + offset;
	}
}
globalThis.Date = FakeDate as DateConstructor;

/** Local time on a day: `at('2026-11-28', 10, 15)`. */
function at(date: IsoDate, hour: number, minute = 0, second = 0): Date {
	const [y, m, d] = date.split('-').map(Number);
	return new RealDate(y, m - 1, d, hour, minute, second);
}

/**
 * Run `fn` as if it were `when`. SQLite fills some timestamps itself (with the real time), so
 * afterwards every timestamp SQLite wrote during `fn` (real time) is moved back to `when`.
 */
function asOf<T>(db: Db, when: Date, fn: () => T): T {
	const realStart = new RealDate(RealDate.now() - 1000).toISOString();
	offset = when.getTime() - RealDate.now();
	try {
		return fn();
	} finally {
		offset = 0;
		const iso = when.toISOString();
		const sqlite = db.$client;
		const tables = sqlite
			.prepare(
				`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'`
			)
			.all() as { name: string }[];
		for (const { name } of tables) {
			const cols = sqlite.prepare(`PRAGMA table_info("${name}")`).all() as { name: string }[];
			for (const col of cols.filter((c) => c.name === 'at' || c.name.endsWith('_at'))) {
				sqlite
					.prepare(`UPDATE "${name}" SET "${col.name}" = ? WHERE "${col.name}" > ?`)
					.run(iso, realStart);
			}
		}
	}
}

// ---------------------------------------------------------------- helpers

let seq = 0;
const mid = () => `demo-${++seq}`;

/** Deterministic randomness, so every run gives the same pictures. */
let state = 42;
function rand(): number {
	state = (state + 0x6d2b79f5) | 0;
	let t = Math.imul(state ^ (state >>> 15), 1 | state);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));

const pcs = (n: number): Qty => [{ value: n, unit: null }];
const q = (value: number, unit: Qty[number]['unit']): Qty => [{ value, unit }];

function run(db: Db, actor: Actor, m: Record<string, unknown> & { type: Mutation['type'] }) {
	return applyMutation(db, actor, { id: mid(), ...m } as Mutation) as Record<string, number>;
}

function listId(db: Db, kind: 'weekly' | 'bulk'): number {
	return db.select().from(lists).where(eq(lists.kind, kind)).get()!.id;
}

function openEntries(db: Db, list: number) {
	return db
		.select()
		.from(listEntries)
		.where(and(eq(listEntries.listId, list), eq(listEntries.status, 'open')))
		.all();
}

// ---------------------------------------------------------------- the shop

/** The family's supermarket, entrance to checkout. Sections get a pause between them. */
const SHOP: string[][] = [
	[
		'Bananas',
		'Apples',
		'Lemons',
		'Limes',
		'Tomatoes',
		'Bell peppers',
		'Courgettes',
		'Cauliflower',
		'Lettuce',
		'Onions',
		'Garlic',
		'Coriander',
		'Ginger',
		'Potatoes'
	],
	['Bread', 'Tortillas'],
	['Chicken thighs', 'Minced beef', 'Stewing beef', 'Ham', 'Bacon'],
	[
		'Milk',
		'Yogurt',
		'Butter',
		'Cream',
		'Sour cream',
		'Grated cheese',
		'Mozzarella',
		'Parmesan',
		'Eggs'
	],
	[
		'Spaghetti',
		'Lasagne sheets',
		'Rice',
		'Coconut milk',
		'Curry paste',
		'Chopped tomatoes',
		'Passata',
		'Tomato puree',
		'Flour',
		'Brown ale',
		'Coffee',
		'Chocolate'
	],
	['Oven chips', 'Frozen peas'],
	['Toilet paper', 'Washing-up liquid', 'Batteries']
];
const ORDER = new Map(SHOP.flat().map((name, i) => [name, i]));
const SECTION = new Map(SHOP.flatMap((s, i) => s.map((name) => [name, i] as const)));

// ---------------------------------------------------------------- recipes

type Line = [string, Qty?, boolean?];
const lines = (ls: Line[]): IngredientInput[] =>
	ls.map(([name, qty = [], optional = false]) => ({ item: { name }, qty, optional }));

function recipes(db: Db, actor: Actor) {
	const save = (
		name: string,
		servings: number,
		minutes: number | null,
		ingredients: IngredientInput[],
		instructions: string | null = null
	) => saveRecipe(db, actor, { name, servings, minutes, instructions, ingredients });

	const bolognese = save(
		'Bolognese',
		4,
		60,
		lines([
			['Minced beef', q(500, 'g')],
			['Onions', pcs(2)],
			['Garlic', pcs(2)],
			['Passata', q(700, 'ml')],
			['Tomato puree', q(1, 'blik')],
			['Carrots', pcs(2)],
			['Olive oil', q(2, 'el')]
		]),
		'Finely chop the onion, garlic and carrot and soften them gently. Brown the mince, add the passata and puree and simmer for an hour.'
	);
	const bechamel = save(
		'Bechamel',
		4,
		15,
		lines([
			['Butter', q(50, 'g')],
			['Flour', q(50, 'g')],
			['Milk', q(500, 'ml')],
			['Nutmeg', [], true]
		]),
		'Melt the butter and stir in the flour; cook for 2 min. Pour in the milk while stirring and let it thicken for 5 min. Season with nutmeg.'
	);
	const id = {
		bolognese,
		bechamel,
		spaghetti: saveRecipe(db, actor, {
			name: 'Spaghetti bolognese',
			servings: 4,
			minutes: 70,
			instructions: null,
			ingredients: [
				{ recipe: { id: bolognese }, multiplier: 1, optional: false },
				...lines([
					['Spaghetti', q(400, 'g')],
					['Parmesan', q(50, 'g'), true]
				])
			]
		}),
		lasagne: saveRecipe(db, actor, {
			name: 'Lasagne',
			servings: 6,
			minutes: 90,
			instructions: [
				'1. Preheat the oven to 200 °C.',
				'2. Layer bolognese, lasagne sheets and bechamel in an oven dish; finish with bechamel.',
				'3. Scatter the cheese over the top and bake for 40 minutes until golden.',
				'4. Leave to rest for 10 min before cutting.'
			].join('\n'),
			ingredients: [
				{ recipe: { id: bolognese }, multiplier: 1, optional: false },
				{ recipe: { id: bechamel }, multiplier: 1, optional: false },
				...lines([
					['Lasagne sheets', q(1, 'pak')],
					['Grated cheese', q(150, 'g')],
					['Courgettes', pcs(1), true]
				])
			]
		}),
		curry: save(
			'Chicken curry',
			4,
			35,
			lines([
				['Chicken thighs', q(600, 'g')],
				['Onions', pcs(2)],
				['Garlic', pcs(3)],
				['Ginger', pcs(1)],
				['Curry paste', q(1, 'pot')],
				['Coconut milk', q(1, 'blik')],
				['Rice', q(300, 'g')],
				['Coriander', q(1, 'bosje'), true],
				['Limes', pcs(1), true]
			])
		),
		tacos: save(
			'Tacos',
			4,
			30,
			lines([
				['Chicken thighs', q(500, 'g')],
				['Tortillas', q(1, 'pak')],
				['Bell peppers', pcs(2)],
				['Onions', pcs(1)],
				['Tomatoes', pcs(3)],
				['Sour cream', q(1, 'pot')],
				['Grated cheese', q(100, 'g')],
				['Coriander', q(1, 'bosje'), true],
				['Limes', pcs(2)]
			])
		),
		cauliflower: save(
			'Cauliflower cheese with ham',
			4,
			50,
			lines([
				['Cauliflower', pcs(1)],
				['Ham', pcs(8)],
				['Butter', q(50, 'g')],
				['Flour', q(50, 'g')],
				['Milk', q(500, 'ml')],
				['Grated cheese', q(150, 'g')],
				['Potatoes', q(1, 'kg')]
			])
		),
		stew: save(
			'Beef and ale stew',
			4,
			180,
			lines([
				['Stewing beef', q(1, 'kg')],
				['Onions', pcs(3)],
				['Brown ale', q(750, 'ml')],
				['Bread', pcs(1)],
				['Mustard', q(2, 'el')],
				['Brown sugar', q(1, 'el')],
				['Bay leaves', [], true],
				['Oven chips', q(1, 'zak')]
			]),
			'Brown the beef, add the onions, pour in the ale. Put a slice of bread spread with mustard on top and simmer gently for three hours.'
		),
		soup: save(
			'Tomato soup with meatballs',
			4,
			45,
			lines([
				['Tomatoes', pcs(6)],
				['Chopped tomatoes', q(1, 'blik')],
				['Onions', pcs(1)],
				['Minced beef', q(300, 'g')],
				['Stock cubes', pcs(2)],
				['Basil', [], true]
			])
		),
		pasta: save(
			'Pasta with courgette and bacon',
			2,
			25,
			lines([
				['Spaghetti', q(250, 'g')],
				['Courgettes', pcs(2)],
				['Bacon', q(150, 'g')],
				['Cream', q(200, 'ml')],
				['Parmesan', q(40, 'g'), true]
			])
		)
	};
	return id;
}

// ---------------------------------------------------------------- what a week looks like

/** Products this family nearly always has: they end up in "Probably at home". */
const PANTRY = new Set([
	'Rice',
	'Flour',
	'Olive oil',
	'Mustard',
	'Brown sugar',
	'Bay leaves',
	'Nutmeg',
	'Stock cubes',
	'Garlic',
	'Spaghetti',
	'Tomato puree',
	'Butter',
	'Ginger'
]);
/** Usually bought; occasionally still there. */
const SOMETIMES = new Set(['Onions', 'Grated cheese', 'Milk', 'Curry paste']);

function checkMeals(db: Db, actor: Actor, list: number, mealIds: number[]) {
	const view = getCheckView(db, list, mealIds);
	const decisions = view.lines.map((l) => {
		const have = PANTRY.has(l.name) ? rand() < 0.9 : SOMETIMES.has(l.name) ? rand() < 0.3 : false;
		return { itemId: l.itemId, decision: have ? ('have' as const) : ('buy' as const) };
	});
	run(db, actor, { type: 'check', listId: list, mealIds, decisions });
}

/** One trip: tick everything in walking order with human pauses; optionally leave some. */
function shop(
	db: Db,
	actor: Actor,
	list: number,
	day: IsoDate,
	notBought: Record<string, 'sold_out' | 'too_pricey' | 'not_needed'> = {}
) {
	const start = at(day, 10, between(0, 40));
	const tripId = asOf(db, start, () => run(db, actor, { type: 'start_trip', listId: list }).tripId);
	const entries = openEntries(db, list)
		.map((e) => ({ e, name: nameOf(db, e.itemId) }))
		.sort((a, b) => (ORDER.get(a.name) ?? 99) - (ORDER.get(b.name) ?? 99));
	let t = start.getTime() + 60_000;
	let section = -1;
	for (const { e, name } of entries) {
		const s = SECTION.get(name) ?? 99;
		t += s !== section ? between(150, 300) * 1000 : between(15, 55) * 1000;
		section = s;
		const when = new RealDate(t);
		const reason = notBought[name];
		asOf(db, when, () =>
			reason
				? run(db, actor, {
						type: 'not_bought',
						entryId: e.id,
						reason,
						tripId,
						at: when.toISOString()
					})
				: run(db, actor, { type: 'tick', entryId: e.id, tripId, at: when.toISOString() })
		);
	}
	asOf(db, new RealDate(t + 4 * 60_000), () => run(db, actor, { type: 'end_trip', tripId }));
}

const names = new Map<number, string>();
function nameOf(db: Db, itemId: number): string {
	if (!names.has(itemId)) {
		const row = db.$client.prepare('SELECT name FROM items WHERE id = ?').get(itemId) as {
			name: string;
		};
		names.set(itemId, row.name);
	}
	return names.get(itemId)!;
}

function itemId(db: Db, name: string): number {
	const row = db.$client
		.prepare('SELECT id FROM items WHERE name = ? AND archived_at IS NULL')
		.get(name) as { id: number };
	return row.id;
}

function add(db: Db, actor: Actor, list: number, name: string, qty: Qty = []) {
	return run(db, actor, { type: 'add', listId: list, item: { name }, qty });
}

// ---------------------------------------------------------------- the families

async function millers(system: ReturnType<typeof openSystemDb>) {
	const household = createHousehold(system, dataDir, DEMO.family, {
		isAdmin: true,
		language: 'en'
	});
	const db = householdDb(dataDir, household);
	setPinHash(db, await hashPin(DEMO.code));
	const alice: Actor = { memberId: findOrCreateMember(db, 'Alice') };
	const bob: Actor = { memberId: findOrCreateMember(db, 'Bob') };
	const charlie: Actor = { memberId: findOrCreateMember(db, 'Charlie') };
	const weekly = listId(db, 'weekly');
	const bulk = listId(db, 'bulk');

	const today = toIsoDate(new RealDate());
	const thisMonday = mondayOf(today);
	const r = asOf(db, at(addDays(thisMonday, -63), 20), () => recipes(db, alice));

	// Eight weeks of history. Recipes rotate; the stew and the soup haven't been made in a while.
	const rotation = [
		[r.curry, r.spaghetti, r.cauliflower, r.tacos],
		[r.lasagne, r.pasta, r.curry, r.soup],
		[r.tacos, r.cauliflower, r.spaghetti, r.stew],
		[r.curry, r.pasta, r.lasagne, r.tacos],
		[r.spaghetti, r.cauliflower, r.curry, r.pasta],
		[r.tacos, r.lasagne, r.curry, r.pasta],
		[r.cauliflower, r.curry, r.tacos, r.spaghetti],
		[r.curry, r.pasta, r.spaghetti, r.tacos]
	];
	for (let w = 8; w >= 1; w--) {
		const monday = addDays(thisMonday, -7 * w);
		const planned = rotation[8 - w];
		const mealIds = asOf(db, at(monday, 19, 30), () =>
			planned.map(
				(recipeId, i) =>
					run(db, i === 2 ? bob : alice, {
						type: 'plan_meal',
						recipeId,
						date: addDays(monday, [0, 1, 3, 5][i])
					}).mealId
			)
		);
		asOf(db, at(monday, 20, 10), () => checkMeals(db, alice, weekly, mealIds));

		// during the week: the usual things, typed by whoever notices
		asOf(db, at(addDays(monday, 2), 8, 5), () => {
			add(db, bob, weekly, 'Milk', pcs(2));
			add(db, bob, weekly, 'Bread');
			if (w % 2 === 0) add(db, charlie, weekly, 'Yogurt');
			if (w !== 3) add(db, charlie, weekly, 'Bananas');
			if (w % 3 !== 1) add(db, alice, weekly, 'Eggs');
			if (w % 2 === 1) add(db, bob, weekly, 'Coffee');
			if (w === 6) add(db, charlie, weekly, 'Chocolate');
		});
		// a product that was dated before, so the shop offers its date chips
		shop(db, alice, weekly, addDays(monday, 5), w === 1 ? { Coriander: 'sold_out' } : {});
		if (w === 2)
			asOf(db, at(addDays(monday, 5), 12), () =>
				run(db, alice, {
					type: 'set_expiry',
					name: 'Chicken thighs',
					date: addDays(monday, 7),
					kind: 'use_by'
				})
			);

		// the meals get made, mostly; last week's Wednesday meal is still open ("Still to make")
		for (const [i, mealId] of mealIds.entries()) {
			const day = addDays(monday, [0, 1, 3, 5][i]);
			if (w === 1 && i === 2) continue;
			asOf(db, at(day, 20, 30), () =>
				run(db, alice, {
					type: 'mark_meal',
					mealId,
					status: w === 4 && i === 1 ? 'skipped' : 'made'
				})
			);
		}
		// every four weeks a bulk trip to a different shop
		if (w % 4 === 0) {
			asOf(db, at(addDays(monday, 6), 9), () => {
				add(db, bob, bulk, 'Toilet paper', q(2, 'pak'));
				add(db, bob, bulk, 'Washing-up liquid');
				add(db, bob, bulk, 'Rice', q(5, 'kg'));
				add(db, bob, bulk, 'Coffee', q(2, 'kg'));
			});
			shop(db, bob, bulk, addDays(monday, 6));
		}
	}

	// This week. Sunday evening: Alice plans and checks four meals.
	const plan = (actor: Actor, recipeId: number | undefined, date: IsoDate, title?: string) =>
		run(db, actor, { type: 'plan_meal', recipeId, title, date }).mealId;
	const now = new RealDate();
	const sundayBefore = at(addDays(thisMonday, -1), 20);
	const checked = asOf(db, sundayBefore, () => [
		plan(alice, r.curry, addDays(thisMonday, 1)),
		plan(alice, r.cauliflower, addDays(thisMonday, 2)),
		plan(bob, r.tacos, addDays(thisMonday, 5)),
		plan(alice, r.stew, addDays(thisMonday, 6))
	]);
	asOf(db, new RealDate(sundayBefore.getTime() + 20 * 60_000), () => {
		checkMeals(db, alice, weekly, checked);
		plan(charlie, undefined, addDays(thisMonday, 4), 'Pizza night');
		add(db, bob, weekly, 'Milk', pcs(2));
		add(db, bob, weekly, 'Bread');
		add(db, charlie, weekly, 'Chocolate');
		add(db, alice, weekly, 'Batteries');
		add(db, bob, bulk, 'Toilet paper', q(2, 'pak'));
		add(db, bob, bulk, 'Washing-up liquid');
		add(db, bob, bulk, 'Sunflower oil', q(2, 'l'));
		// a duplicate for "Tidy up products"; and the staple "Pasta" this family never uses
		add(db, charlie, weekly, 'Tomato');
		run(db, alice, { type: 'archive_item', itemId: itemId(db, 'Pasta') });
		// buttermilk is a baking ingredient in this family, not dairy: Alice's pick (Categories)
		add(db, alice, weekly, 'Buttermilk', q(500, 'ml'));
		const baking = db.$client.prepare("SELECT id FROM categories WHERE name = 'Baking'").get() as {
			id: number;
		};
		run(db, alice, {
			type: 'set_item_category',
			itemId: itemId(db, 'Buttermilk'),
			categoryId: baking.id
		});
	});
	// Chicken thighs bought earlier must go before Saturday: the week suggests moving the tacos.
	asOf(db, sundayBefore, () =>
		run(db, alice, {
			type: 'set_expiry',
			name: 'Chicken thighs',
			date: addDays(thisMonday, 3),
			kind: 'use_by'
		})
	);
	// Bob adds lasagne for Thursday afterwards: its ingredients wait to be checked.
	asOf(db, new RealDate(Math.min(now.getTime(), sundayBefore.getTime() + 60 * 60_000)), () =>
		plan(bob, r.lasagne, addDays(thisMonday, 3))
	);

	asOf(db, sundayBefore, () =>
		run(db, bob, {
			type: 'set_day_note',
			date: addDays(thisMonday, 6),
			note: 'Grandma visits'
		})
	);

	asOf(db, sundayBefore, () =>
		run(db, bob, {
			type: 'set_family_note',
			note: [
				'# Party on Saturday the 9th',
				'- [x] invite the neighbours',
				'- [ ] **who makes dessert?**',
				'- [ ] pick a starter',
				'',
				'Charlie: choose a meal for *Wednesday* please!'
			].join('\n')
		})
	);

	// "Next time" on the lasagne, written after the last time it was made
	asOf(db, sundayBefore, () =>
		run(db, bob, {
			type: 'set_recipe_note',
			recipeId: r.lasagne,
			note: 'Make the bechamel a bit thicker, or the lasagne runs.'
		})
	);

	// Stars on a few favourites (the rest stay unrated: stars are optional)
	asOf(db, sundayBefore, () => {
		for (const [recipeId, stars] of [
			[r.lasagne, 5],
			[r.stew, 5],
			[r.curry, 4],
			[r.tacos, 3]
		] as const)
			run(db, alice, { type: 'set_recipe_stars', recipeId, stars });
	});

	// The lasagne and its sub-recipes as an assistant would structure them
	asOf(db, sundayBefore, () => structureDemo(db, bob, r));

	// The two shops by name (the bulk list went to the wholesaler), so shop mode shows which one.
	const shopOf = (list: number) =>
		(db.$client.prepare('SELECT shop_id FROM lists WHERE id = ?').get(list) as { shop_id: number })
			.shop_id;
	const supermarket = shopOf(weekly);
	run(db, alice, { type: 'rename_shop', shopId: supermarket, name: 'Supermarket' });
	run(db, bob, { type: 'rename_shop', shopId: shopOf(bulk), name: 'Wholesaler' });

	// Settings: a loyalty card (for the supermarket) and two assistants.
	saveCard(db, alice, {
		name: 'Supermarket',
		code: '2710045218831',
		format: 'ean13',
		shopId: supermarket
	});
	createToken(db, alice, household.id, {
		label: 'Claude',
		memberId: alice.memberId!,
		scope: 'full',
		locale: 'en'
	});
	createToken(db, alice, household.id, {
		label: 'Kitchen tablet',
		memberId: bob.memberId!,
		scope: 'add',
		locale: 'en'
	});

	// Two recipes shared with everyone.
	publishRecipe(system, db, alice, household.id, r.stew, 'Alice');
	publishRecipe(system, db, alice, household.id, r.lasagne, 'Alice');

	console.log(`${DEMO.family}:`, recompute(db));
}

async function hendersons(system: ReturnType<typeof openSystemDb>) {
	const household = createHousehold(system, dataDir, 'The Hendersons', { language: 'en' });
	const db = householdDb(dataDir, household);
	setPinHash(db, await hashPin('demo-hendersons'));
	const rose: Actor = { memberId: findOrCreateMember(db, 'Rose') };
	const save = (
		name: string,
		servings: number,
		minutes: number,
		ls: Line[],
		instructions: string
	) => saveRecipe(db, rose, { name, servings, minutes, instructions, ingredients: lines(ls) });
	const pie = save(
		'Chicken and mushroom pie',
		4,
		75,
		[
			['Chicken', q(1, 'kg')],
			['Mushrooms', q(250, 'g')],
			['Butter', q(60, 'g')],
			['Flour', q(60, 'g')],
			['Lemons', pcs(1)],
			['Puff pastry', q(1, 'pak')]
		],
		'Poach the chicken, keep the stock. Make a roux, add the stock, finish with lemon juice. Top with pastry and bake.'
	);
	const sponge = save(
		'Victoria sponge',
		12,
		60,
		[
			['Flour', q(225, 'g')],
			['Butter', q(225, 'g')],
			['Caster sugar', q(225, 'g')],
			['Eggs', pcs(4)],
			['Baking powder', q(2, 'tl')],
			['Raspberry jam', q(1, 'pot')]
		],
		'Cream the butter and sugar, beat in the eggs, fold in the flour. Bake in two tins; sandwich with jam.'
	);
	const mash = save(
		'Sausages with carrot mash',
		4,
		40,
		[
			['Potatoes', q(1, 'kg')],
			['Carrots', q(500, 'g')],
			['Onions', pcs(1)],
			['Sausages', pcs(4)],
			['Butter', q(30, 'g')],
			['Nutmeg', [], true]
		],
		'Boil the potatoes and carrots together, mash with butter. Fry the sausages.'
	);
	for (const id of [pie, sponge, mash])
		publishRecipe(system, db, rose, household.id, id, 'Grandma Rose');
}

async function main() {
	rmSync(dataDir, { recursive: true, force: true });
	const system = openSystemDb(join(dataDir, SYSTEM_DB));
	setAdminHash(system, await hashPin(DEMO.adminPassword));
	await millers(system);
	await hendersons(system);
	console.log(`Demo data in ${dataDir}. Sign in as "${DEMO.family}" with code "${DEMO.code}".`);
}

await main();

/** What `set_recipe_structure` would get from an assistant for the demo lasagne. */
function structureDemo(
	db: Db,
	actor: Actor,
	r: { lasagne: number; bolognese: number; bechamel: number }
) {
	const step = (
		id: string,
		text: string,
		uses: [string, string?][],
		minutes: number | null,
		handsOff = false,
		after: string[] | null = null
	) => ({
		id,
		text,
		uses: uses.map(([ref, prep]) => (prep ? { ref, prep } : { ref })),
		minutes,
		handsOff,
		after
	});
	// Bolognese: L1 Minced beef, L2 Onions, L3 Garlic, L4 Passata, L5 Tomato puree, L6 Carrots, L7 Olive oil
	setRecipeStructure(db, actor, r.bolognese, {
		parts: [
			{
				id: 'sauce',
				name: 'Sauce',
				recipe: null,
				steps: [
					step(
						'chop',
						'Finely chop the onion, garlic and carrot.',
						[
							['L2', 'finely chopped'],
							['L3', 'finely chopped'],
							['L6', 'finely chopped']
						],
						8
					),
					step(
						'soften',
						'Soften them gently in the olive oil.',
						[['L7'], ['L2'], ['L3'], ['L6']],
						7
					),
					step('mince', 'Brown the mince.', [['L1']], 6),
					step('tomato', 'Add the passata and the puree.', [['L4'], ['L5']], 2),
					step('simmer', 'Simmer gently for an hour.', [], 60, true)
				]
			}
		]
	});
	// Bechamel: L1 Butter, L2 Flour, L3 Milk, L4 Nutmeg
	setRecipeStructure(db, actor, r.bechamel, {
		parts: [
			{
				id: 'bechamel',
				name: 'Bechamel',
				recipe: null,
				steps: [
					step(
						'roux',
						'Melt the butter and stir in the flour; cook for 2 min.',
						[['L1'], ['L2']],
						3
					),
					step(
						'milk',
						'Pour in the milk while stirring and let it thicken for 5 min.',
						[['L3']],
						6
					),
					step('season', 'Season with nutmeg.', [['L4', 'grated']], 1)
				]
			}
		]
	});
	// Lasagne: L1 Bolognese, L2 Bechamel, L3 Lasagne sheets, L4 Grated cheese, L5 Courgettes
	setRecipeStructure(db, actor, r.lasagne, {
		parts: [
			{ id: 'bolognese', name: 'Bolognese', recipe: 'L1', steps: [] },
			{ id: 'bechamel', name: 'Bechamel', recipe: 'L2', steps: [] },
			{
				id: 'finish',
				name: 'Finish',
				recipe: null,
				steps: [
					step('oven', 'Preheat the oven to 200 °C.', [], 15, true, ['bolognese']),
					step(
						'layers',
						'Layer bolognese, lasagne sheets and bechamel in an oven dish; finish with bechamel.',
						[['L1'], ['L3'], ['L5', 'sliced'], ['L2']],
						10,
						false,
						['bolognese', 'bechamel']
					),
					step(
						'bake',
						'Scatter the cheese over the top and bake until golden.',
						[['L4']],
						40,
						true,
						['layers', 'oven']
					),
					step('rest', 'Leave to rest before cutting.', [], 10, true)
				]
			}
		]
	});
}

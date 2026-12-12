// A demo server: two families with eight weeks of made-up history, so the screenshots show what
// the app has learned (walking order, "wellicht in huis", regulars, suggestions).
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
		'Bananen',
		'Appels',
		'Citroenen',
		'Limoenen',
		'Tomaten',
		'Paprika',
		'Courgette',
		'Witloof',
		'Sla',
		'Uien',
		'Look',
		'Koriander',
		'Gember',
		'Aardappelen'
	],
	['Brood', 'Tortilla’s'],
	['Kippendijen', 'Gehakt', 'Stoofvlees', 'Hesp', 'Spek'],
	[
		'Melk',
		'Yoghurt',
		'Boter',
		'Room',
		'Zure room',
		'Geraspte kaas',
		'Mozzarella',
		'Parmezaan',
		'Eieren'
	],
	[
		'Spaghetti',
		'Lasagnevellen',
		'Rijst',
		'Kokosmelk',
		'Currypasta',
		'Tomatenblokjes',
		'Passata',
		'Tomatenpuree',
		'Bloem',
		'Bruin bier',
		'Koffie',
		'Chocolade'
	],
	['Frieten', 'Erwten'],
	['Wc-papier', 'Afwasmiddel', 'Batterijen']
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
			['Gehakt', q(500, 'g')],
			['Uien', pcs(2)],
			['Look', pcs(2)],
			['Passata', q(700, 'ml')],
			['Tomatenpuree', q(1, 'blik')],
			['Wortelen', pcs(2)],
			['Olijfolie', q(2, 'el')]
		]),
		'Ui, look en wortel fijn snijden en zacht stoven. Gehakt rul bakken, passata en puree erbij, een uur laten pruttelen.'
	);
	const bechamel = save(
		'Bechamel',
		4,
		15,
		lines([
			['Boter', q(50, 'g')],
			['Bloem', q(50, 'g')],
			['Melk', q(500, 'ml')],
			['Nootmuskaat', [], true]
		]),
		'Smelt de boter en roer de bloem erdoor; laat 2 min garen. Giet de melk er al roerend bij en laat 5 min indikken. Kruid met nootmuskaat.'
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
					['Parmezaan', q(50, 'g'), true]
				])
			]
		}),
		lasagne: saveRecipe(db, actor, {
			name: 'Lasagne',
			servings: 6,
			minutes: 90,
			instructions: [
				'1. Verwarm de oven voor op 200 °C.',
				'2. Leg in een ovenschaal laagjes bolognese, lasagnevellen en bechamel; eindig met bechamel.',
				'3. Strooi de kaas erover en bak 40 minuten tot goudbruin.',
				'4. Laat 10 min rusten voor je aansnijdt.'
			].join('\n'),
			ingredients: [
				{ recipe: { id: bolognese }, multiplier: 1, optional: false },
				{ recipe: { id: bechamel }, multiplier: 1, optional: false },
				...lines([
					['Lasagnevellen', q(1, 'pak')],
					['Geraspte kaas', q(150, 'g')],
					['Courgette', pcs(1), true]
				])
			]
		}),
		curry: save(
			'Kipcurry',
			4,
			35,
			lines([
				['Kippendijen', q(600, 'g')],
				['Uien', pcs(2)],
				['Look', pcs(3)],
				['Gember', pcs(1)],
				['Currypasta', q(1, 'pot')],
				['Kokosmelk', q(1, 'blik')],
				['Rijst', q(300, 'g')],
				['Koriander', q(1, 'bosje'), true],
				['Limoenen', pcs(1), true]
			])
		),
		tacos: save(
			'Tacos',
			4,
			30,
			lines([
				['Kippendijen', q(500, 'g')],
				['Tortilla’s', q(1, 'pak')],
				['Paprika', pcs(2)],
				['Uien', pcs(1)],
				['Tomaten', pcs(3)],
				['Zure room', q(1, 'pot')],
				['Geraspte kaas', q(100, 'g')],
				['Koriander', q(1, 'bosje'), true],
				['Limoenen', pcs(2)]
			])
		),
		witloof: save(
			'Witloof met hesp en kaas',
			4,
			50,
			lines([
				['Witloof', pcs(8)],
				['Hesp', pcs(8)],
				['Boter', q(50, 'g')],
				['Bloem', q(50, 'g')],
				['Melk', q(500, 'ml')],
				['Geraspte kaas', q(150, 'g')],
				['Aardappelen', q(1, 'kg')]
			])
		),
		stoofvlees: save(
			'Stoofvlees met frietjes',
			4,
			180,
			lines([
				['Stoofvlees', q(1, 'kg')],
				['Uien', pcs(3)],
				['Bruin bier', q(750, 'ml')],
				['Brood', pcs(1)],
				['Mosterd', q(2, 'el')],
				['Bruine suiker', q(1, 'el')],
				['Laurier', [], true],
				['Frieten', q(1, 'zak')]
			]),
			'Vlees aanbraden, uien erbij, blussen met bier. Boterham met mosterd bovenop, drie uur zacht laten stoven.'
		),
		soep: save(
			'Tomatensoep met balletjes',
			4,
			45,
			lines([
				['Tomaten', pcs(6)],
				['Tomatenblokjes', q(1, 'blik')],
				['Uien', pcs(1)],
				['Gehakt', q(300, 'g')],
				['Bouillonblokjes', pcs(2)],
				['Basilicum', [], true]
			])
		),
		pasta: save(
			'Pasta met courgette en spek',
			2,
			25,
			lines([
				['Spaghetti', q(250, 'g')],
				['Courgette', pcs(2)],
				['Spek', q(150, 'g')],
				['Room', q(200, 'ml')],
				['Parmezaan', q(40, 'g'), true]
			])
		)
	};
	return id;
}

// ---------------------------------------------------------------- what a week looks like

/** Products this family nearly always has: they end up in "Wellicht in huis". */
const PANTRY = new Set([
	'Rijst',
	'Bloem',
	'Olijfolie',
	'Mosterd',
	'Bruine suiker',
	'Laurier',
	'Nootmuskaat',
	'Bouillonblokjes',
	'Look',
	'Spaghetti',
	'Tomatenpuree',
	'Boter',
	'Gember'
]);
/** Usually bought; occasionally still there. */
const SOMETIMES = new Set(['Uien', 'Geraspte kaas', 'Melk', 'Currypasta']);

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

async function peeters(system: ReturnType<typeof openSystemDb>) {
	const household = createHousehold(system, dataDir, DEMO.family, { isAdmin: true });
	const db = householdDb(dataDir, household);
	setPinHash(db, await hashPin(DEMO.code));
	const lies: Actor = { memberId: findOrCreateMember(db, 'Lies') };
	const tom: Actor = { memberId: findOrCreateMember(db, 'Tom') };
	const noor: Actor = { memberId: findOrCreateMember(db, 'Noor') };
	const weekly = listId(db, 'weekly');
	const bulk = listId(db, 'bulk');

	const today = toIsoDate(new RealDate());
	const thisMonday = mondayOf(today);
	const r = asOf(db, at(addDays(thisMonday, -63), 20), () => recipes(db, lies));

	// Eight weeks of history. Recipes rotate; Stoofvlees and the soup haven't been made in a while.
	const rotation = [
		[r.curry, r.spaghetti, r.witloof, r.tacos],
		[r.lasagne, r.pasta, r.curry, r.soep],
		[r.tacos, r.witloof, r.spaghetti, r.stoofvlees],
		[r.curry, r.pasta, r.lasagne, r.tacos],
		[r.spaghetti, r.witloof, r.curry, r.pasta],
		[r.tacos, r.lasagne, r.curry, r.pasta],
		[r.witloof, r.curry, r.tacos, r.spaghetti],
		[r.curry, r.pasta, r.spaghetti, r.tacos]
	];
	for (let w = 8; w >= 1; w--) {
		const monday = addDays(thisMonday, -7 * w);
		const planned = rotation[8 - w];
		const mealIds = asOf(db, at(monday, 19, 30), () =>
			planned.map(
				(recipeId, i) =>
					run(db, i === 2 ? tom : lies, {
						type: 'plan_meal',
						recipeId,
						date: addDays(monday, [0, 1, 3, 5][i])
					}).mealId
			)
		);
		asOf(db, at(monday, 20, 10), () => checkMeals(db, lies, weekly, mealIds));

		// during the week: the usual things, typed by whoever notices
		asOf(db, at(addDays(monday, 2), 8, 5), () => {
			add(db, tom, weekly, 'Melk', pcs(2));
			add(db, tom, weekly, 'Brood');
			if (w % 2 === 0) add(db, noor, weekly, 'Yoghurt');
			if (w !== 3) add(db, noor, weekly, 'Bananen');
			if (w % 3 !== 1) add(db, lies, weekly, 'Eieren');
			if (w % 2 === 1) add(db, tom, weekly, 'Koffie');
			if (w === 6) add(db, noor, weekly, 'Chocolade');
		});
		// a product that was dated before, so the shop offers its date chips
		shop(db, lies, weekly, addDays(monday, 5), w === 1 ? { Koriander: 'sold_out' } : {});
		if (w === 2)
			asOf(db, at(addDays(monday, 5), 12), () =>
				run(db, lies, {
					type: 'set_expiry',
					name: 'Kippendijen',
					date: addDays(monday, 7),
					kind: 'use_by'
				})
			);

		// the meals get made, mostly; last week's Wednesday meal is still open ("Nog te maken")
		for (const [i, mealId] of mealIds.entries()) {
			const day = addDays(monday, [0, 1, 3, 5][i]);
			if (w === 1 && i === 2) continue;
			asOf(db, at(day, 20, 30), () =>
				run(db, lies, {
					type: 'mark_meal',
					mealId,
					status: w === 4 && i === 1 ? 'skipped' : 'made'
				})
			);
		}
		// every four weeks a bulk trip to a different shop
		if (w % 4 === 0) {
			asOf(db, at(addDays(monday, 6), 9), () => {
				add(db, tom, bulk, 'Wc-papier', q(2, 'pak'));
				add(db, tom, bulk, 'Afwasmiddel');
				add(db, tom, bulk, 'Rijst', q(5, 'kg'));
				add(db, tom, bulk, 'Koffie', q(2, 'kg'));
			});
			shop(db, tom, bulk, addDays(monday, 6));
		}
	}

	// This week. Monday evening: Lies plans and checks four meals.
	const plan = (actor: Actor, recipeId: number | undefined, date: IsoDate, title?: string) =>
		run(db, actor, { type: 'plan_meal', recipeId, title, date }).mealId;
	const now = new RealDate();
	const sundayBefore = at(addDays(thisMonday, -1), 20);
	const checked = asOf(db, sundayBefore, () => [
		plan(lies, r.curry, addDays(thisMonday, 1)),
		plan(lies, r.witloof, addDays(thisMonday, 2)),
		plan(tom, r.tacos, addDays(thisMonday, 5)),
		plan(lies, r.stoofvlees, addDays(thisMonday, 6))
	]);
	asOf(db, new RealDate(sundayBefore.getTime() + 20 * 60_000), () => {
		checkMeals(db, lies, weekly, checked);
		plan(noor, undefined, addDays(thisMonday, 4), 'Pizza-avond');
		add(db, tom, weekly, 'Melk', pcs(2));
		add(db, tom, weekly, 'Brood');
		add(db, noor, weekly, 'Chocolade');
		add(db, lies, weekly, 'Batterijen');
		add(db, tom, bulk, 'Wc-papier', q(2, 'pak'));
		add(db, tom, bulk, 'Afwasmiddel');
		add(db, tom, bulk, 'Zonnebloemolie', q(2, 'l'));
		// a duplicate for "Producten opruimen"; and the staple "Pasta" this family never uses
		add(db, noor, weekly, 'Tomaat');
		run(db, lies, { type: 'archive_item', itemId: itemId(db, 'Pasta') });
		// karnemelk is a baking ingredient in this family, not dairy: Lies's pick (Categorieën)
		add(db, lies, weekly, 'Karnemelk', q(500, 'ml'));
		const bakspullen = db.$client
			.prepare("SELECT id FROM categories WHERE name = 'Bakspullen'")
			.get() as { id: number };
		run(db, lies, {
			type: 'set_item_category',
			itemId: itemId(db, 'Karnemelk'),
			categoryId: bakspullen.id
		});
	});
	// Kippendijen bought earlier must go before Saturday: the week suggests moving the tacos.
	asOf(db, sundayBefore, () =>
		run(db, lies, {
			type: 'set_expiry',
			name: 'Kippendijen',
			date: addDays(thisMonday, 3),
			kind: 'use_by'
		})
	);
	// Tom adds lasagne for Thursday afterwards: its ingredients wait to be checked.
	asOf(db, new RealDate(Math.min(now.getTime(), sundayBefore.getTime() + 60 * 60_000)), () =>
		plan(tom, r.lasagne, addDays(thisMonday, 3))
	);

	// "Volgende keer" on the lasagne, written after the last time it was made
	asOf(db, sundayBefore, () =>
		run(db, tom, {
			type: 'set_recipe_note',
			recipeId: r.lasagne,
			note: 'Bechamel iets dikker, anders loopt de lasagne uit.'
		})
	);

	// Stars on a few favourites (the rest stay unrated: stars are optional)
	asOf(db, sundayBefore, () => {
		for (const [recipeId, stars] of [
			[r.lasagne, 5],
			[r.stoofvlees, 5],
			[r.curry, 4],
			[r.tacos, 3]
		] as const)
			run(db, lies, { type: 'set_recipe_stars', recipeId, stars });
	});

	// The lasagne and its sub-recipes as an assistant would structure them
	asOf(db, sundayBefore, () => structureDemo(db, tom, r));

	// The two shops by name (the bulk list went to the wholesaler), so shop mode shows which one.
	const shopOf = (list: number) =>
		(db.$client.prepare('SELECT shop_id FROM lists WHERE id = ?').get(list) as { shop_id: number })
			.shop_id;
	const supermarket = shopOf(weekly);
	run(db, lies, { type: 'rename_shop', shopId: supermarket, name: 'Supermarkt' });
	run(db, tom, { type: 'rename_shop', shopId: shopOf(bulk), name: 'Groothandel' });

	// Instellingen: a loyalty card (for the supermarket) and two assistants.
	saveCard(db, lies, {
		name: 'Supermarkt',
		code: '2710045218831',
		format: 'ean13',
		shopId: supermarket
	});
	createToken(db, lies, household.id, {
		label: 'Claude',
		memberId: lies.memberId!,
		scope: 'full',
		locale: 'en'
	});
	createToken(db, lies, household.id, {
		label: 'Keukentablet',
		memberId: tom.memberId!,
		scope: 'add',
		locale: 'en'
	});

	// Two recipes shared with everyone.
	publishRecipe(system, db, lies, household.id, r.stoofvlees, 'Lies');
	publishRecipe(system, db, lies, household.id, r.lasagne, 'Lies');

	console.log('Familie Peeters:', recompute(db));
}

async function janssens(system: ReturnType<typeof openSystemDb>) {
	const household = createHousehold(system, dataDir, 'Familie Janssens');
	const db = householdDb(dataDir, household);
	setPinHash(db, await hashPin('demo-janssens'));
	const rita: Actor = { memberId: findOrCreateMember(db, 'Rita') };
	const save = (
		name: string,
		servings: number,
		minutes: number,
		ls: Line[],
		instructions: string
	) => saveRecipe(db, rita, { name, servings, minutes, instructions, ingredients: lines(ls) });
	const vav = save(
		'Vol-au-vent',
		4,
		75,
		[
			['Kip', q(1, 'kg')],
			['Champignons', q(250, 'g')],
			['Gehaktballetjes', q(300, 'g')],
			['Boter', q(60, 'g')],
			['Bloem', q(60, 'g')],
			['Citroenen', pcs(1)],
			['Bladerdeeggebakjes', pcs(4)]
		],
		'Kip zacht laten koken, bouillon bewaren. Roux, bouillon erbij, afwerken met citroensap.'
	);
	const wafels = save(
		'Luikse wafels',
		12,
		120,
		[
			['Bloem', q(500, 'g')],
			['Boter', q(250, 'g')],
			['Parelsuiker', q(250, 'g')],
			['Gist', q(1, 'zak')],
			['Melk', q(200, 'ml')],
			['Eieren', pcs(2)]
		],
		'Deeg laten rijzen, parelsuiker op het einde erdoor, bakken in een wafelijzer.'
	);
	const stoemp = save(
		'Wortelstoemp met worst',
		4,
		40,
		[
			['Aardappelen', q(1, 'kg')],
			['Wortelen', q(500, 'g')],
			['Uien', pcs(1)],
			['Worsten', pcs(4)],
			['Boter', q(30, 'g')],
			['Nootmuskaat', [], true]
		],
		'Aardappelen en wortelen samen koken, stampen met boter. Worsten bakken.'
	);
	for (const id of [vav, wafels, stoemp])
		publishRecipe(system, db, rita, household.id, id, 'Oma Rita');
}

async function main() {
	rmSync(dataDir, { recursive: true, force: true });
	const system = openSystemDb(join(dataDir, SYSTEM_DB));
	setAdminHash(system, await hashPin(DEMO.adminPassword));
	await peeters(system);
	await janssens(system);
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
	// Bolognese: L1 Gehakt, L2 Uien, L3 Look, L4 Passata, L5 Tomatenpuree, L6 Wortelen, L7 Olijfolie
	setRecipeStructure(db, actor, r.bolognese, {
		parts: [
			{
				id: 'saus',
				name: 'Saus',
				recipe: null,
				steps: [
					step(
						'snijden',
						'Snijd ui, look en wortel fijn.',
						[
							['L2', 'fijn gesneden'],
							['L3', 'fijn gesneden'],
							['L6', 'fijn gesneden']
						],
						8
					),
					step('stoven', 'Stoof ze zacht in de olijfolie.', [['L7'], ['L2'], ['L3'], ['L6']], 7),
					step('gehakt', 'Bak het gehakt rul.', [['L1']], 6),
					step('tomaat', 'Doe de passata en de puree erbij.', [['L4'], ['L5']], 2),
					step('pruttelen', 'Laat een uur zacht pruttelen.', [], 60, true)
				]
			}
		]
	});
	// Bechamel: L1 Boter, L2 Bloem, L3 Melk, L4 Nootmuskaat
	setRecipeStructure(db, actor, r.bechamel, {
		parts: [
			{
				id: 'bechamel',
				name: 'Bechamel',
				recipe: null,
				steps: [
					step(
						'roux',
						'Smelt de boter en roer de bloem erdoor; laat 2 min garen.',
						[['L1'], ['L2']],
						3
					),
					step('melk', 'Giet de melk er al roerend bij en laat 5 min indikken.', [['L3']], 6),
					step('kruiden', 'Kruid met nootmuskaat.', [['L4', 'geraspt']], 1)
				]
			}
		]
	});
	// Lasagne: L1 Bolognese, L2 Bechamel, L3 Lasagnevellen, L4 Geraspte kaas, L5 Courgette
	setRecipeStructure(db, actor, r.lasagne, {
		parts: [
			{ id: 'bolognese', name: 'Bolognese', recipe: 'L1', steps: [] },
			{ id: 'bechamel', name: 'Bechamel', recipe: 'L2', steps: [] },
			{
				id: 'afwerken',
				name: 'Afwerken',
				recipe: null,
				steps: [
					step('oven', 'Verwarm de oven voor op 200 °C.', [], 15, true, ['bolognese']),
					step(
						'lagen',
						'Leg in een ovenschaal laagjes bolognese, lasagnevellen en bechamel; eindig met bechamel.',
						[['L1'], ['L3'], ['L5', 'in plakjes'], ['L2']],
						10,
						false,
						['bolognese', 'bechamel']
					),
					step('bakken', 'Strooi de kaas erover en bak tot goudbruin.', [['L4']], 40, true, [
						'lagen',
						'oven'
					]),
					step('rusten', 'Laat rusten voor je aansnijdt.', [], 10, true)
				]
			}
		]
	});
}

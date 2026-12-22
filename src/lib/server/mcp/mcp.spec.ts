/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return -- tool results are untyped JSON text */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { subscribe } from '../bus';
import { migrateDb, openDb, type Db } from '../db/client';
import {
	categories,
	events,
	expiries,
	itemAliases,
	items,
	listEntries,
	meals,
	members,
	recipes,
	type ApiTokenScope
} from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation } from '../list/mutations';
import { getListView } from '../list/queries';
import { pendingCheckSummary } from '../recipes/check';
import { getRecipe, saveRecipe } from '../recipes/recipes';
import { getCookRecipe } from '../recipes/cook';
import { ALL_TOOLS, buildMcpServer, handleMcpRequest, toolsFor } from './server';
import { runTool, type McpContext } from './tool';
import { promptsFor } from './prompts';
import { resourcesFor } from './resources';
import { stem } from './tools/list';
import { getSummary } from './summary';
import { addByVoice, joinNames, parseVoiceRequest, VoiceError } from './voice';
import { setLocaleSource, type Locale } from '../../i18n/index';

/** the connection's language, as the hook sets it per request; English unless a test says so */
let locale: Locale | undefined;
setLocaleSource(() => locale);
afterEach(() => (locale = undefined));

const TODAY = '2026-12-02'; // a Wednesday
const HOUSEHOLD = 41;
let db: Db;
let lies: number;
let published: number;
let unsubscribe: () => void;

function ctx(scope: ApiTokenScope = 'full'): McpContext {
	return {
		db,
		householdId: HOUSEHOLD,
		actor: { memberId: lies, tokenId: 5 },
		scope,
		today: () => TODAY
	};
}

async function call(
	name: string,
	args: Record<string, unknown> = {},
	scope: ApiTokenScope = 'full'
) {
	const def = ALL_TOOLS.find((t) => t.name === name);
	if (!def) throw new Error(`no tool ${name}`);
	const result = await runTool(ctx(scope), def, args);
	const text = result.content[0].text;
	if (result.isError) return { error: text };
	return JSON.parse(text);
}

const openEntries = () =>
	getListView(db)
		.entries.filter((e) => e.status === 'open')
		.map((e) => [e.name, e.qty]);

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	lies = db.insert(members).values({ name: 'Lies' }).returning().get().id;
	published = 0;
	unsubscribe = subscribe(HOUSEHOLD, () => published++);
});
afterEach(() => unsubscribe());

describe('scopes', () => {
	it('lists only the tools a scope allows', () => {
		const names = (s: ApiTokenScope) => toolsFor(s).map((t) => t.name);
		expect(names('add').sort()).toEqual(
			[
				'add_items',
				'add_meal',
				'get_categories',
				'get_list',
				'get_regulars',
				'search_products'
			].sort()
		);
		expect(names('read')).not.toContain('add_items');
		expect(names('read')).toContain('get_week');
		expect(names('read').every((n) => !ALL_TOOLS.find((t) => t.name === n)!.write)).toBe(true);
		expect(names('full')).toHaveLength(ALL_TOOLS.length);
		// never a tool that applies the check
		expect(ALL_TOOLS.map((t) => t.name).some((n) => n.includes('apply'))).toBe(false);
	});

	it.each([
		['read', 'add_items', { text: 'melk' }],
		['add', 'remove_entry', { entry_id: 1 }],
		['add', 'get_week', {}],
		['read', 'add_meal', { date: TODAY, title: 'Pizza' }]
	] as const)('%s cannot call %s', async (scope, name, args) => {
		expect(await call(name, args, scope)).toEqual({ error: `tool not available: ${name}` });
		expect(openEntries()).toEqual([]);
		expect(published).toBe(0);
	});

	it('hides disallowed tools from tools/list over MCP', async () => {
		const client = await connect('read');
		const { tools } = await client.listTools();
		expect(tools.map((t) => t.name)).not.toContain('add_items');
		expect(tools.find((t) => t.name === 'get_list')?.annotations?.readOnlyHint).toBe(true);
		await client.close();
	});
});

describe('list tools', () => {
	it('adds named items with amounts, logs events as the member and publishes', async () => {
		const r = await call('add_items', { text: 'rijst, 2 uien\n600 g gehakt' });
		expect(
			r.results.map((l: { status: string; product: string }) => [l.status, l.product])
		).toEqual([
			['added', 'Rijst'],
			['added', 'Uien'],
			['added', 'Gehakt']
		]);
		expect(r.results[0].new_product).toBe(false);
		expect(r.results[1].new_product).toBe(true);
		expect(r.results[2].amount_on_list).toBe('600 g');
		expect(openEntries()).toEqual([
			['Rijst', []],
			['Uien', [{ value: 2, unit: null }]],
			['Gehakt', [{ value: 600, unit: 'g' }]]
		]);
		const added = db.select().from(events).where(eq(events.type, 'entry_added')).all();
		expect(added).toHaveLength(3);
		expect(added.every((e) => e.memberId === lies && e.payload?.tokenId === 5)).toBe(true);
		expect(published).toBe(1);
	});

	it('asks instead of creating a near-duplicate', async () => {
		await call('add_items', { text: 'tomaten' });
		const r = await call('add_items', { text: 'tomaat, peer' });
		expect(r.results[0]).toMatchObject({ status: 'needs_choice', candidates: ['Tomaten'] });
		expect(r.results[1]).toMatchObject({ status: 'needs_choice', candidates: ['Peper'] });
		expect(r.note).toBeTruthy();
		expect(openEntries().map(([n]) => n)).toEqual(['Tomaten']);

		const again = await call('add_items', { text: 'peer', create_new: true });
		expect(again.results[0]).toMatchObject({ status: 'added', product: 'Peer', new_product: true });
	});

	it('does not add twice when retried with the same request_id', async () => {
		await call('add_items', { text: '2 uien', request_id: 'abc' });
		await call('add_items', { text: '2 uien', request_id: 'abc' });
		expect(openEntries()).toEqual([['Uien', [{ value: 2, unit: null }]]]);
		await call('add_items', { text: '2 uien', request_id: 'def' });
		expect(openEntries()).toEqual([['Uien', [{ value: 4, unit: null }]]]);
	});

	it('uses the bulk list when asked', async () => {
		await call('add_items', { text: 'wc-papier', list: 'bulk' });
		const r = await call('get_list', { list: 'bulk' });
		expect(r.lists).toHaveLength(1);
		expect(r.lists[0]).toMatchObject({ list: 'bulk', name: 'Grote inkoop' });
		expect(r.lists[0].entries.map((e: { name: string }) => e.name)).toEqual(['Wc-papier']);
	});

	it('changes, ticks, marks not bought and removes entries', async () => {
		await call('add_items', { text: 'melk' });
		const id = (await call('get_list', { list: 'weekly' })).lists[0].entries[0].entry_id;
		expect(await call('set_amount', { entry_id: id, amount: '2 l' })).toEqual({
			entry_id: id,
			amount: '2 l'
		});
		expect(await call('set_amount', { entry_id: id, amount: 'veel' })).toHaveProperty('error');
		await call('not_bought', { entry_id: id, reason: 'sold_out' });
		const entry = (await call('get_list')).lists[0].entries[0];
		expect(entry).toMatchObject({ status: 'not_bought', not_bought: { reason: 'sold out' } });
		await call('untick', { entry_id: id });
		await call('tick', { entry_id: id });
		expect(db.select().from(listEntries).get()?.status).toBe('bought');
		await call('remove_entry', { entry_id: id });
		expect(db.select().from(listEntries).all()).toEqual([]);
		expect(await call('tick', { entry_id: 999 })).toEqual({ error: 'entry not found' });
	});

	it('searches products by name and alias', async () => {
		const uien = db
			.insert(items)
			.values({ name: 'Uien', normalizedName: 'uien' })
			.returning()
			.get();
		db.insert(itemAliases)
			.values({ itemId: uien.id, alias: 'onions', normalizedAlias: 'onions', source: 'user' })
			.run();
		const r = await call('search_products', { query: 'onion' });
		expect(r.products[0]).toMatchObject({ name: 'Uien', matched_alias: 'onions' });
	});
});

describe('stem', () => {
	it('folds Dutch plurals and doubled letters', () => {
		expect(stem('tomaten')).toBe(stem('tomaat'));
		expect(stem('kippen')).toBe('kip');
		expect(stem('appels')).toBe('appel');
		expect(stem('melk')).toBe('melk');
	});
});

describe('week tools', () => {
	let curry: number;
	beforeEach(() => {
		curry = saveRecipe(
			db,
			{ memberId: lies },
			{
				name: 'Curry',
				servings: 4,
				instructions: null,
				ingredients: [
					{ item: { name: 'Kip' }, qty: [{ value: 500, unit: 'g' }], optional: false },
					{ item: { name: 'Rijst' }, qty: [{ value: 300, unit: 'g' }], optional: false }
				]
			}
		);
	});

	it('plans a meal without touching the list; it waits for a person to check', async () => {
		const r = await call('add_meal', { date: '2026-12-03', recipe_id: curry });
		expect(r).toMatchObject({ date: '2026-12-03', day: 'thursday', recipe_id: curry });
		expect(openEntries()).toEqual([]);
		const weekly = getListView(db).lists.find((l) => l.kind === 'weekly')!.id;
		expect(pendingCheckSummary(db, weekly)?.meals.map((m) => m.title)).toEqual(['Curry']);

		const check = await call('get_check');
		expect(check.meals.map((m: { title: string }) => m.title)).toEqual(['Curry']);
		expect(check.to_buy.map((l: { product: string }) => l.product)).toContain('Kip');
		// reading the check changes nothing
		expect(openEntries()).toEqual([]);

		const week = await call('get_week');
		const thursday = week.days.find((d: { date: string }) => d.date === '2026-12-03');
		expect(thursday.meals[0]).toMatchObject({ title: 'Curry', ingredients_to_check: 2 });
	});

	it('sets, shows and clears the note on a day', async () => {
		const date = '2026-12-04';
		const day = async () =>
			(await call('get_week')).days.find((d: { date: string }) => d.date === date);
		expect(await call('set_day_note', { date, note: 'Grandma visits' })).toEqual({
			date,
			day: 'friday',
			note: 'Grandma visits'
		});
		expect(await day()).toMatchObject({ note: 'Grandma visits', meals: [] });
		await call('set_day_note', { date, note: '' });
		expect(await day()).not.toHaveProperty('note');
		expect(await call('set_day_note', { date, note: 'x' }, 'add')).toHaveProperty('error');
	});

	it('sets, shows and clears the family note', async () => {
		const note = '# Party\n- [ ] choose a meal';
		expect(await call('set_family_note', { note })).toEqual({ note });
		expect((await call('get_week')).family_note).toMatchObject({ text: note });
		await call('set_family_note', { note: '' });
		expect(await call('get_week')).not.toHaveProperty('family_note');
		expect(await call('set_family_note', { note: 'x' }, 'add')).toHaveProperty('error');
	});

	it('links a recipe by its exact name; free text otherwise', async () => {
		const linked = await call('add_meal', { date: TODAY, title: 'curry' });
		expect(linked.recipe_id).toBe(curry);
		const free = await call('add_meal', { date: TODAY, title: 'Pizza-avond' });
		expect(free.recipe_id).toBeUndefined();
		expect(
			db
				.select({ t: meals.title })
				.from(meals)
				.all()
				.map((m) => m.t)
		).toEqual(['Curry', 'Pizza-avond']);
		expect(await call('add_meal', { date: TODAY })).toEqual({ error: 'give recipe_id or title' });
	});

	it('asks instead of planning a free-text meal that resembles a recipe', async () => {
		const lasagne = saveRecipe(
			db,
			{ memberId: lies },
			{
				name: 'Lasagne bolognese',
				servings: 4,
				instructions: null,
				ingredients: [{ item: { name: 'Gehakt' }, qty: [], optional: false }]
			}
		);
		for (const title of ['lasagne', 'Currys', 'kipcurry met rijst']) {
			const r = await call('add_meal', { date: TODAY, title });
			expect(r.status).toBe('needs_choice');
		}
		expect((await call('add_meal', { date: TODAY, title: 'lasagne' })).candidates).toEqual([
			{ recipe_id: lasagne, name: 'Lasagne bolognese' }
		]);
		expect(db.select().from(meals).all()).toEqual([]);

		const free = await call('add_meal', { date: TODAY, title: 'lasagne', free_text: true });
		expect(free.status).toBe('planned');
		expect(free.recipe_id).toBeUndefined();
		const linked = await call('add_meal', { date: TODAY, recipe_id: lasagne });
		expect(linked).toMatchObject({ status: 'planned', recipe_id: lasagne });
		expect(await call('add_meal', { date: '2026-13-01', title: 'x' })).toHaveProperty('error');
	});

	it('gives a free-text meal a recipe, by id or name, without touching the list', async () => {
		const { meal_id } = await call('add_meal', { date: '2026-12-04', title: 'Pizza-avond' });
		expect(await call('link_meal_recipe', { meal_id, recipe: 'Curr' })).toMatchObject({
			status: 'needs_choice',
			candidates: [{ recipe_id: curry, name: 'Curry' }]
		});
		expect(await call('link_meal_recipe', { meal_id, recipe: 'Wafels' })).toHaveProperty('error');
		expect(await call('link_meal_recipe', { meal_id })).toEqual({
			error: 'give recipe_id or recipe'
		});

		const r = await call('link_meal_recipe', { meal_id, recipe: 'curry' });
		expect(r).toMatchObject({
			status: 'linked',
			recipe_id: curry,
			title: 'Curry',
			ingredients_to_check: 2
		});
		expect(db.select().from(meals).get()).toMatchObject({ date: '2026-12-04', recipeId: curry });
		expect(openEntries()).toEqual([]);
		expect(published).toBeGreaterThan(0);

		const other = saveRecipe(
			db,
			{ memberId: lies },
			{ name: 'Soep', servings: 2, instructions: null, ingredients: [] }
		);
		expect(await call('link_meal_recipe', { meal_id, recipe_id: other })).toEqual({
			error: 'meal already has a recipe'
		});
		expect(await call('link_meal_recipe', { meal_id, recipe_id: curry }, 'add')).toEqual({
			error: 'tool not available: link_meal_recipe'
		});
	});

	it('moves, marks and removes meals; suggests and reports dates', async () => {
		const { meal_id } = await call('add_meal', { date: TODAY, recipe_id: curry });
		await call('move_meal', { meal_id, date: '2026-12-05' });
		await call('mark_meal', { meal_id, status: 'made' });
		expect(db.select().from(meals).get()).toMatchObject({ date: '2026-12-05', status: 'made' });
		await call('remove_meal', { meal_id });
		expect(db.select().from(meals).all()).toEqual([]);
		expect(await call('suggest_meals')).toEqual({ suggestions: [] });
		expect(await call('get_expiring')).toMatchObject({
			today: TODAY,
			products: [],
			suggested_move: null
		});
	});
});

describe('recipe tools', () => {
	it('returns sub-recipes with their ingredients, steps, and amounts for other servings', async () => {
		const actor = { memberId: lies };
		const sauce = saveRecipe(db, actor, {
			name: 'Saus',
			servings: 4,
			instructions: 'Laat 5 min indikken.',
			ingredients: [{ item: { name: 'Melk' }, qty: [{ value: 500, unit: 'ml' }], optional: false }]
		});
		const dish = saveRecipe(db, actor, {
			name: 'Schotel',
			servings: 4,
			instructions: '1. Alles in een schaal.\n2. Bak 20 min.',
			ingredients: [
				{ recipe: { id: sauce }, multiplier: 1, optional: false },
				{ item: { name: 'Kaas' }, qty: [{ value: 200, unit: 'g' }], optional: true }
			]
		});
		const recipe = await call('get_recipe', { recipe_id: dish, servings: 6 });
		expect(recipe).toMatchObject({ servings: 4, scaled_to_servings: 6 });
		expect(recipe.ingredients).toEqual([
			{
				ref: 'L1',
				sub_recipe: 'Saus',
				sub_recipe_id: sauce,
				multiplier: 1,
				ingredients: [{ product: 'Melk', amount: '750 ml' }]
			},
			{ ref: 'L2', product: 'Kaas', amount: '300 g', optional: true }
		]);
		expect(recipe.steps).toEqual([
			{ recipe: 'Saus', steps: ['Laat 5 min indikken.'] },
			{ recipe: 'Schotel', steps: ['Alles in een schaal.', 'Bak 20 min.'] }
		]);
		const plain = await call('get_recipe', { recipe_id: dish });
		expect(plain.scaled_to_servings).toBeUndefined();
		expect(plain.ingredients[1].amount).toBe('200 g');
	});

	it('imports pasted text without saving, then saves the confirmed lines and learns names', async () => {
		const text = 'Pancakes\n\nIngredients\n- 200 g flour\n- 2 eggs\n\nInstructions\nMix and bake.';
		const imported = await call('import_recipe', { text });
		expect(imported.lines.length).toBe(2);
		expect(await call('list_recipes')).toEqual({ recipes: [] });

		const saved = await call('save_recipe', {
			name: 'Pannenkoeken',
			original_text: text,
			ingredients: imported.lines.map(
				(l: {
					product: string;
					product_id?: number;
					amount: string;
					source: string;
					english: string;
				}) => ({
					product_id: l.product_id,
					product: l.product,
					amount: l.amount ?? '',
					source: l.source,
					english: l.english
				})
			)
		});
		expect(saved).toMatchObject({ name: 'Pannenkoeken', ingredients: 2 });
		const recipe = await call('get_recipe', { recipe_id: saved.recipe_id });
		expect(recipe.ingredients.map((i: { amount: string }) => i.amount)).toEqual(['200 g', '2']);
		expect(
			db
				.select({ alias: itemAliases.alias })
				.from(itemAliases)
				.all()
				.map((a) => a.alias)
		).toContain('eggs');
		expect(published).toBe(1);
	});
});

async function connect(scope: ApiTokenScope) {
	const server = buildMcpServer(ctx(scope));
	const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
	await server.connect(serverSide);
	const client = new Client({ name: 'test', version: '1.0.0' });
	await client.connect(clientSide);
	return client;
}

describe('MCP round trip', () => {
	it('lists tools, adds items and reads the list through an MCP client', async () => {
		const client = await connect('add');
		const { tools } = await client.listTools();
		expect(tools.map((t) => t.name)).toContain('add_items');
		await client.callTool({ name: 'add_items', arguments: { text: 'melk, 2 uien' } });
		const result = await client.callTool({ name: 'get_list', arguments: {} });
		const view = JSON.parse((result.content as { text: string }[])[0].text);
		expect(view.lists[0].entries.map((e: { name: string }) => e.name)).toEqual(['Melk', 'Uien']);
		await client.close();
	});

	it('answers stateless Streamable HTTP requests with JSON', async () => {
		const post = (body: unknown) =>
			handleMcpRequest(
				ctx('read'),
				new Request('http://localhost/mcp', {
					method: 'POST',
					headers: {
						'content-type': 'application/json',
						accept: 'application/json, text/event-stream'
					},
					body: JSON.stringify(body)
				})
			);
		const init = await post({
			jsonrpc: '2.0',
			id: 1,
			method: 'initialize',
			params: {
				protocolVersion: '2025-06-18',
				capabilities: {},
				clientInfo: { name: 'test', version: '1' }
			}
		});
		expect(init.status).toBe(200);
		expect(init.headers.get('mcp-session-id')).toBeNull();
		expect((await init.json()).result.serverInfo.name).toBe('misencart');

		const list = await post({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
		const names = (await list.json()).result.tools.map((t: { name: string }) => t.name);
		expect(names).toContain('get_list');
		expect(names).not.toContain('add_items');
	});
});

describe('resources and prompts', () => {
	it('offers what the scope allows', () => {
		expect(resourcesFor('add').map((r) => r.uri)).toEqual([
			'misencart://list/weekly',
			'misencart://list/bulk'
		]);
		expect(resourcesFor('read').map((r) => r.uri)).toContain('misencart://week/current');
		expect(promptsFor('read').map((p) => p.name)).toEqual([
			'what_to_buy',
			'cook',
			'check_expiring'
		]);
		expect(promptsFor('full').map((p) => p.name)).toContain('categorize');
		expect(promptsFor('add').map((p) => p.name)).toEqual(['what_to_buy', 'add_to_list']);
		expect(promptsFor('full').map((p) => p.name)).toEqual([
			'what_to_buy',
			'add_to_list',
			'plan_week',
			'structure_recipe',
			'cook',
			'categorize',
			'check_expiring'
		]);
	});

	it('reads the list, the week and a recipe as resources over MCP', async () => {
		await call('add_items', { text: 'melk' });
		const bolo = saveRecipe(
			db,
			{ memberId: lies },
			{
				name: 'Bolognese',
				servings: 4,
				minutes: null,
				instructions: null,
				ingredients: [{ item: { name: 'Gehakt' }, qty: [], optional: false }]
			}
		);
		const client = await connect('read');
		const read = async (uri: string) =>
			JSON.parse(((await client.readResource({ uri })).contents[0] as { text: string }).text);

		const { resources } = await client.listResources();
		expect(resources.map((r) => r.uri)).toEqual(
			expect.arrayContaining(['misencart://list/weekly', `misencart://recipes/${bolo}`])
		);
		expect((await read('misencart://list/weekly')).lists[0].entries[0].name).toBe('Melk');
		expect((await read('misencart://week/current')).today).toBe(TODAY);
		expect((await read(`misencart://recipes/${bolo}`)).ingredients[0].product).toBe('Gehakt');
		await expect(client.readResource({ uri: 'misencart://recipes/999' })).rejects.toThrow();
		await client.close();

		const adder = await connect('add');
		await expect(adder.readResource({ uri: 'misencart://week/current' })).rejects.toThrow();
		await adder.close();
	});

	it('fills in prompts with their arguments', async () => {
		const client = await connect('full');
		const { prompts } = await client.listPrompts();
		expect(prompts.find((p) => p.name === 'plan_week')?.title).toBe('Plan my week');
		const got = await client.getPrompt({
			name: 'add_to_list',
			arguments: { items: 'melk, 2 uien' }
		});
		const text = (got.messages[0].content as { text: string }).text;
		expect(text).toContain('melk, 2 uien');
		expect(text).toContain('add_items');
		const plan = await client.getPrompt({ name: 'plan_week', arguments: { meals: '4' } });
		expect((plan.messages[0].content as { text: string }).text).toContain('4 meals');
		const cook = await client.getPrompt({
			name: 'cook',
			arguments: { recipe: 'puttanesca', servings: '2' }
		});
		const cookText = (cook.messages[0].content as { text: string }).text;
		expect(cookText).toContain('puttanesca, for 2 people');
		expect(cookText).toContain('get_recipe');
		await client.close();
	});

	it("speaks the connection's language", async () => {
		locale = 'nl';
		const client = await connect('full');
		const { prompts } = await client.listPrompts();
		expect(prompts.find((p) => p.name === 'plan_week')?.title).toBe('Plan mijn week');
		const plan = await client.getPrompt({ name: 'plan_week', arguments: { meals: '4' } });
		expect((plan.messages[0].content as { text: string }).text).toContain('4 maaltijden');
		const { resources } = await client.listResources();
		expect(resources.map((r) => r.title)).toContain('Weekmenu');
		await client.close();
	});
});

describe('voice add (POST /api/add)', () => {
	const request = (body: string, type: string) =>
		new Request('http://localhost/api/add', {
			method: 'POST',
			headers: { 'content-type': type },
			body
		});

	it('reads JSON, forms and plain text', async () => {
		expect(
			await parseVoiceRequest(request('{"text":"melk","list":"bulk"}', 'application/json'))
		).toEqual({
			text: 'melk',
			list: 'bulk',
			request_id: undefined
		});
		expect(
			await parseVoiceRequest(request('text=2+uien', 'application/x-www-form-urlencoded'))
		).toMatchObject({ text: '2 uien', list: 'weekly' });
		expect(await parseVoiceRequest(request(' koffie ', 'text/plain'))).toMatchObject({
			text: 'koffie'
		});
		await expect(parseVoiceRequest(request('{}', 'application/json'))).rejects.toBeInstanceOf(
			VoiceError
		);
		await expect(
			parseVoiceRequest(request('{"text":"x","list":"pantry"}', 'application/json'))
		).rejects.toBeInstanceOf(VoiceError);
	});

	it('adds without asking: same word goes to the product, anything else is new', async () => {
		await call('add_items', { text: 'tomaten' });
		const r = addByVoice(ctx('add'), { text: 'tomaat, peer, 2 uien', list: 'weekly' });
		expect(r.added.map((a) => [a.product, a.new_product])).toEqual([
			['Tomaten', false],
			['Peer', true],
			['Uien', true]
		]);
		expect(r.speech).toBe('Put Tomaten, Peer and Uien on the list.');
		expect(openEntries().map(([n]) => n)).toEqual(['Tomaten', 'Peer', 'Uien']);
	});

	it('is idempotent with a request id and needs an add scope', () => {
		addByVoice(ctx('full'), { text: 'melk', list: 'bulk', request_id: 'r1' });
		const again = addByVoice(ctx('full'), { text: 'melk', list: 'bulk', request_id: 'r1' });
		expect(again.speech).toBe('Put Melk on the big shop.');
		locale = 'nl';
		expect(addByVoice(ctx('full'), { text: 'melk', list: 'bulk', request_id: 'r1' }).speech).toBe(
			'Melk op de grote inkoop gezet.'
		);
		expect(getListView(db).entries).toHaveLength(1);
		expect(() => addByVoice(ctx('read'), { text: 'melk', list: 'weekly' })).toThrow(VoiceError);
	});

	it("joins names in the connection's language", () => {
		expect(joinNames(['a'])).toBe('a');
		expect(joinNames(['a', 'b'])).toBe('a and b');
		expect(joinNames(['a', 'b', 'c'])).toBe('a, b and c');
		locale = 'nl';
		expect(joinNames(['a', 'b', 'c'])).toBe('a, b en c');
	});
});

describe('recipe structure', () => {
	const lasagneLike = () => {
		const bolo = saveRecipe(
			db,
			{ memberId: null },
			{
				name: 'Bolognese',
				servings: 4,
				instructions: 'Stoof de ui. Laat een uur pruttelen.',
				ingredients: [{ item: { name: 'Uien' }, qty: [{ value: 2, unit: null }], optional: false }]
			}
		);
		const id = saveRecipe(
			db,
			{ memberId: null },
			{
				name: 'Lasagne',
				servings: 6,
				instructions: 'Verwarm de oven. Leg laagjes. Bak 40 minuten.',
				ingredients: [
					{ recipe: { id: bolo }, multiplier: 1, optional: false },
					{ item: { name: 'Lasagnevellen' }, qty: [{ value: 1, unit: 'pak' }], optional: false }
				]
			}
		);
		return { bolo, id };
	};
	const structure = {
		parts: [
			{ id: 'bolognese', name: 'Bolognese', recipe: 'L1' },
			{
				id: 'afwerken',
				name: 'Afwerken',
				steps: [
					{ id: 'oven', text: 'Verwarm de oven.', minutes: 15, hands_off: true, after: [] },
					{
						id: 'lagen',
						text: 'Leg laagjes.',
						uses: [{ ref: 'L1' }, { ref: 'L2' }],
						after: ['bolognese']
					},
					{
						id: 'bak',
						text: 'Bak 40 minuten.',
						minutes: 40,
						hands_off: true,
						after: ['lagen', 'oven']
					}
				]
			}
		]
	};

	it('gives refs, stores a structure, and reports it as current, then stale after an edit', async () => {
		const { id } = lasagneLike();
		const before = await call('get_recipe', { recipe_id: id });
		expect(before.ingredients.map((l: { ref: string }) => l.ref)).toEqual(['L1', 'L2']);
		expect(before.ingredients[0].ingredients[0].ref).toBeUndefined();
		expect(before.structure_status).toBe('none');

		published = 0;
		const saved = await call('set_recipe_structure', { recipe_id: id, structure });
		expect(saved).toMatchObject({ structure_status: 'current', parts: 2, steps: 3 });
		// "lagen" has no duration: 2 of 3 is too few for the app's timeline
		expect(saved).toMatchObject({ steps_without_minutes: ['lagen'], timeline: false });
		expect(saved.note).toMatch(/without a timeline/);
		expect(published).toBe(1);
		const after = await call('get_recipe', { recipe_id: id, include_structure: true });
		expect(after.structure_status).toBe('current');
		expect(after.structure[1].steps[2]).toMatchObject({ handsOff: true, after: ['lagen', 'oven'] });
		const listed = await call('list_recipes');
		expect(listed.recipes.find((r: { recipe_id: number }) => r.recipe_id === id).structure).toBe(
			'current'
		);

		// editing the method makes it stale, but keeps it
		const r = getRecipe(db, id)!;
		saveRecipe(
			db,
			{ memberId: null },
			{
				id,
				name: r.name,
				servings: r.servings,
				instructions: 'Verwarm de oven. Leg laagjes. Bak 45 minuten.',
				ingredients: [
					{ recipe: { id: r.components[0].recipeId }, multiplier: 1, optional: false },
					{ item: { id: r.ingredients[0].itemId }, qty: r.ingredients[0].qty, optional: false }
				]
			}
		);
		expect((await call('get_recipe', { recipe_id: id })).structure_status).toBe('stale');
		expect(getCookRecipe(db, id)?.structureStale).toBe(true);

		const removed = await call('set_recipe_structure', { recipe_id: id, structure: null });
		expect(removed.structure_status).toBe('none');
		const logged = db.select().from(events).where(eq(events.type, 'recipe_structured')).all();
		expect(logged.map((e) => (e.payload as { steps: number }).steps)).toEqual([3, 0]);
	});

	it('refuses a structure that does not fit the recipe, and a read-only token', async () => {
		const { id } = lasagneLike();
		const bad = await call('set_recipe_structure', {
			recipe_id: id,
			structure: {
				parts: [{ id: 'x', name: 'X', steps: [{ id: 's', text: 'x', uses: [{ ref: 'L7' }] }] }]
			}
		});
		expect(bad.error).toMatch(/unknown ref/);
		expect(
			(await call('set_recipe_structure', { recipe_id: id, structure }, 'read')).error
		).toMatch(/not available/);
		expect((await call('set_recipe_structure', { recipe_id: 999, structure })).error).toMatch(
			/not found/
		);
	});
});

describe('editing and removing recipes', () => {
	const soup = () =>
		call('save_recipe', {
			name: 'Tomatensoep',
			servings: 4,
			instructions: 'Kook alles.',
			ingredients: [
				{ product: 'Tomaten', amount: '6' },
				{ product: 'Uien', amount: '1' }
			]
		}) as Promise<{ recipe_id: number }>;

	it('changes only the fields given, keeps the lines, and replaces them when asked', async () => {
		const { recipe_id } = await soup();
		published = 0;
		const renamed = await call('update_recipe', {
			recipe_id,
			name: 'Tomatensoep met balletjes',
			minutes: 40
		});
		expect(renamed).toMatchObject({ name: 'Tomatensoep met balletjes', ingredients: 2 });
		expect(published).toBe(1);
		let r = getRecipe(db, recipe_id)!;
		expect(r).toMatchObject({ servings: 4, minutes: 40, instructions: 'Kook alles.' });
		expect(r.ingredients.map((i) => i.name)).toEqual(['Tomaten', 'Uien']);

		const balls = await call('save_recipe', {
			name: 'Balletjes',
			ingredients: [{ product: 'Gehakt', amount: '300 g' }]
		});
		await call('update_recipe', {
			recipe_id,
			instructions: null,
			ingredients: [
				{ product: 'Tomaten', amount: '8' },
				{ sub_recipe_id: balls.recipe_id, multiplier: 0.5 }
			]
		});
		r = getRecipe(db, recipe_id)!;
		expect(r.instructions).toBeNull();
		expect(r.ingredients.map((i) => [i.name, i.qty])).toEqual([
			['Tomaten', [{ value: 8, unit: null }]]
		]);
		expect(r.components).toMatchObject([{ recipeId: balls.recipe_id, multiplier: 0.5 }]);
	});

	it('reports a structure as stale after a change', async () => {
		const { recipe_id } = await soup();
		await call('set_recipe_structure', {
			recipe_id,
			structure: {
				parts: [
					{
						id: 'p',
						name: 'Soep',
						steps: [{ id: 's', text: 'Kook alles.', uses: [{ ref: 'L1' }] }]
					}
				]
			}
		});
		expect((await call('update_recipe', { recipe_id, servings: 6 })).structure_status).toBe(
			'current'
		);
		expect(
			(await call('update_recipe', { recipe_id, instructions: 'Kook alles 20 min.' }))
				.structure_status
		).toBe('stale');
	});

	it('refuses recipes shared by another family, unknown recipes, loops and read-only keys', async () => {
		const { recipe_id } = await soup();
		db.update(recipes).set({ linkedPublicId: 77 }).where(eq(recipes.id, recipe_id)).run();
		expect((await call('update_recipe', { recipe_id, name: 'X' })).error).toMatch(/read-only/);
		expect((await call('update_recipe', { recipe_id: 999, name: 'X' })).error).toMatch(/not found/);
		const other = await soup();
		expect(
			(
				await call('update_recipe', {
					recipe_id: other.recipe_id,
					ingredients: [{ sub_recipe_id: other.recipe_id }]
				})
			).error
		).toMatch(/loop/);
		expect((await call('update_recipe', { recipe_id, name: 'X' }, 'read')).error).toMatch(
			/not available/
		);
		expect((await call('delete_recipe', { recipe_id }, 'read')).error).toMatch(/not available/);
	});

	it('removes a recipe, says where it is still used, and keeps those working', async () => {
		const balls = await call('save_recipe', {
			name: 'Balletjes',
			ingredients: [{ product: 'Gehakt', amount: '300 g' }]
		});
		const soupId = (
			await call('save_recipe', {
				name: 'Soep',
				ingredients: [{ sub_recipe_id: balls.recipe_id }, { product: 'Tomaten', amount: '6' }]
			})
		).recipe_id;
		const removed = await call('delete_recipe', { recipe_id: balls.recipe_id });
		expect(removed).toMatchObject({ removed: true, still_used_in: ['Soep'] });
		expect((await call('list_recipes')).recipes.map((r: { name: string }) => r.name)).toEqual([
			'Soep'
		]);
		const soup = await call('get_recipe', { recipe_id: soupId });
		expect(soup.ingredients[0]).toMatchObject({ sub_recipe: 'Balletjes' });
		expect((await call('delete_recipe', { recipe_id: balls.recipe_id })).error).toMatch(
			/not found/
		);
		const logged = db.select().from(events).where(eq(events.type, 'recipe_archived')).all();
		expect(logged).toHaveLength(1);
	});
});

describe('dashboard summary (GET /api/summary)', () => {
	const itemId = (name: string) =>
		db.select({ id: items.id }).from(items).where(eq(items.name, name)).get()!.id;

	it('is all zeros on a fresh family', () => {
		expect(getSummary(db, TODAY)).toEqual({
			weekly: 0,
			bulk: 0,
			today: '',
			meals_left: 0,
			to_check: 0,
			expiring: 0
		});
	});

	it('counts both lists, today, the rest of the week, checks and dates', async () => {
		await call('add_items', { text: 'melk, 2 uien' });
		await call('add_items', { text: 'wc-papier', list: 'bulk' });
		const curry = saveRecipe(
			db,
			{ memberId: lies },
			{
				name: 'Curry',
				servings: 4,
				instructions: null,
				ingredients: [
					{ item: { name: 'Kip' }, qty: [{ value: 500, unit: 'g' }], optional: false },
					{ item: { name: 'Rijst' }, qty: [{ value: 300, unit: 'g' }], optional: false }
				]
			}
		);
		await call('add_meal', { date: TODAY, recipe_id: curry });
		const pizza = await call('add_meal', { date: TODAY, title: 'Pizza-avond' });
		await call('mark_meal', { meal_id: pizza.meal_id, status: 'skipped' });
		await call('add_meal', { date: TODAY, title: 'Soep' });
		await call('add_meal', { date: '2026-12-06', title: 'Stoofvlees' }); // Sunday
		await call('add_meal', { date: '2026-12-07', title: 'Volgende week' });
		await call('add_meal', { date: '2026-11-30', title: 'Vorige keer' });
		db.insert(expiries)
			.values([
				{ itemId: itemId('Kip'), date: '2026-12-04', kind: 'use_by' },
				{ itemId: itemId('Rijst'), date: '2026-12-05', kind: 'best_before' }
			])
			.run();

		expect(getSummary(db, TODAY)).toEqual({
			weekly: 2,
			bulk: 1,
			today: 'Curry · Soep',
			meals_left: 3,
			to_check: 1,
			expiring: 1
		});
	});
});

describe('categories', () => {
	const member = (itemName: string, category: string) => {
		const itemId = db.select().from(items).where(eq(items.name, itemName)).get()!.id;
		const categoryId = db.select().from(categories).where(eq(categories.name, category)).get()!.id;
		applyMutation(
			db,
			{ memberId: lies },
			{
				id: `member-pick-${itemName}`,
				type: 'set_item_category',
				itemId,
				categoryId
			}
		);
	};

	it('shows each product with its category and who set it', async () => {
		await call('add_items', { text: 'melk, karnemelk, komijn' });
		member('Karnemelk', 'Bakspullen');
		const r = await call('get_categories', {}, 'read');
		expect(r.categories).toContainEqual({ name: 'Zuivel', products: 1 });
		expect(r.products).toEqual([
			{ name: 'Karnemelk', category: 'Bakspullen', set_by: 'family' },
			{ name: 'Komijn', category: null, set_by: null },
			{ name: 'Melk', category: 'Zuivel', set_by: 'name' }
		]);
		const list = await call('get_list', { list: 'weekly' });
		expect(list.lists[0].entries.find((e: { name: string }) => e.name === 'Melk').category).toBe(
			'Zuivel'
		);
		const all = await call('get_categories', { scope: 'all' });
		expect(all.products.length).toBeGreaterThan(3);
	});

	it("sorts products, creates categories, and leaves the family's picks until confirmed", async () => {
		await call('add_items', { text: 'karnemelk, komijn, tofu' });
		member('Karnemelk', 'Bakspullen');
		const r = await call('set_categories', {
			assign: [
				{ product: 'komijn', category: 'Kruiden' },
				{ product: 'Tofu', category: 'zuivel' },
				{ product: 'Karnemelk', category: 'Zuivel' },
				{ product: 'Ananassap', category: 'Drank' },
				{ product: 'Tofu', category: 'Vegetarisch' }
			],
			new_categories: ['kruiden']
		});
		expect(r).toMatchObject({
			created_categories: ['Kruiden'],
			set: ['Komijn', 'Tofu'],
			family_choices: [
				{
					product: 'Karnemelk',
					family_category: 'Bakspullen',
					picked_by: 'Lies',
					suggested: 'Zuivel'
				}
			],
			errors: [
				{ product: 'Ananassap', error: 'no product with this name' },
				{ product: 'Tofu', error: expect.stringContaining('new_categories') }
			]
		});
		expect(published).toBeGreaterThan(0);

		const again = await call('set_categories', {
			assign: [{ product: 'Karnemelk', category: 'Zuivel' }],
			override_family: true
		});
		expect(again.set).toEqual(['Karnemelk']);
		const after = await call('get_categories');
		expect(after.products).toContainEqual({
			name: 'Karnemelk',
			category: 'Zuivel',
			set_by: 'family'
		});
	});

	it('renames and removes categories', async () => {
		await call('add_items', { text: 'melk' });
		const r = await call('edit_categories', {
			rename: [{ category: 'zuivel', to: 'Melk & kaas' }],
			remove: ['Diepvries']
		});
		expect(r.renamed).toEqual([{ from: 'Zuivel', to: 'Melk & kaas' }]);
		expect(r.removed).toEqual(['Diepvries']);
		expect(r.categories).not.toContain('Diepvries');
		expect((await call('get_categories')).products).toEqual([
			{ name: 'Melk', category: 'Melk & kaas', set_by: 'name' }
		]);
		expect(await call('edit_categories', { remove: ['Bestaat niet'] })).toEqual({
			error: 'no category "Bestaat niet"'
		});
	});

	it('can only be changed with the full scope', async () => {
		expect(
			await call('set_categories', { assign: [{ product: 'Zout', category: null }] }, 'add')
		).toEqual({ error: 'tool not available: set_categories' });
	});
});

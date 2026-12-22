import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Mutation } from '../../mutations';
import { parseMutation } from '../../mutations';
import { migrateDb, openDb, type Db } from '../db/client';
import { events, items, lists, meals, members, recipes } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation } from '../list/mutations';
import { getListView } from '../list/queries';
import { getCheckView, pendingCheckSummary } from '../recipes/check';
import { saveRecipe } from '../recipes/recipes';
import { getWeekView, menuDays } from './week';

let db: Db;
let weekly: number;
let n = 0;
let lies: number;
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const run = (m: DistributiveOmit<Mutation, 'id'>, memberId: number | null = null) =>
	applyMutation(db, { memberId }, { id: `week-test-${++n}`, ...m });
const plan = (
	m: { recipeId?: number; title?: string; date?: string | null },
	memberId: number | null = null
) => (run({ type: 'plan_meal', ...m }, memberId) as { mealId: number }).mealId;

const TODAY = '2026-12-02'; // a Wednesday in week 49
let curry: number;

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	weekly = db.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
	lies = db.insert(members).values({ name: 'Lies' }).returning().get().id;
	curry = saveRecipe(
		db,
		{ memberId: null },
		{
			name: 'Kipcurry',
			servings: 4,
			instructions: null,
			ingredients: [
				{ item: { name: 'Kippendijen' }, qty: [{ value: 600, unit: 'g' }], optional: false },
				{ item: { name: 'Uien' }, qty: [{ value: 2, unit: null }], optional: false }
			]
		}
	);
});

describe('week view', () => {
	it('places meals on their days, stacked in order, with who added them', () => {
		plan({ recipeId: curry, date: '2026-11-30' }, lies);
		plan({ title: 'Pizza-avond', date: '2026-12-04' });
		plan({ title: 'Restjes', date: '2026-12-04' });
		const week = getWeekView(db, TODAY);
		expect(week).toMatchObject({ today: TODAY, monday: '2026-11-30', week: 49 });
		expect(week.days.map((d) => d.meals.map((m) => m.title))).toEqual([
			['Kipcurry'],
			[],
			[],
			[],
			['Pizza-avond', 'Restjes'],
			[],
			[]
		]);
		expect(week.days[0].meals[0]).toMatchObject({
			addedBy: 'Lies',
			ingredientCount: 2,
			toCheck: 2
		});
		expect(week.days[4].meals[0]).toMatchObject({ recipeId: null, ingredientCount: 0, toCheck: 0 });
	});

	it('keeps one note per day, apart from the meals', () => {
		const note = (date: string) => getWeekView(db, TODAY).days.find((d) => d.date === date)?.note;
		run({ type: 'set_day_note', date: '2026-12-04', note: '  Grandma visits ' }, lies);
		run({ type: 'set_day_note', date: '2026-12-04', note: 'Grandma visits' }); // no change, no event
		expect(note('2026-12-04')).toBe('Grandma visits');
		expect(note('2026-12-03')).toBeNull();
		// a day with only a note is still free
		expect(menuDays(db, '2026-12-04', 1)).toEqual({});
		run({ type: 'set_day_note', date: '2026-12-04', note: 'Christmas party' });
		expect(note('2026-12-04')).toBe('Christmas party');
		run({ type: 'set_day_note', date: '2026-12-04', note: ' ' });
		expect(note('2026-12-04')).toBeNull();
		const logged = db.select().from(events).where(eq(events.type, 'day_note_set')).all();
		expect(logged.map((e) => e.payload)).toEqual([
			{ date: '2026-12-04', note: 'Grandma visits', from: null },
			{ date: '2026-12-04', note: 'Christmas party', from: 'Grandma visits' },
			{ date: '2026-12-04', note: null, from: 'Christmas party' }
		]);
	});

	it('runs on to a note next week, not to one further ahead', () => {
		run({ type: 'set_day_note', date: '2027-06-01', note: 'Birthday' });
		expect(getWeekView(db, TODAY).days).toHaveLength(7);
		run({ type: 'set_day_note', date: '2026-12-09', note: 'Christmas party' });
		expect(getWeekView(db, TODAY).days.at(-1)).toMatchObject({
			date: '2026-12-09',
			note: 'Christmas party',
			meals: []
		});
		// it shows once its own week comes
		expect(getWeekView(db, '2027-06-01').days[1].note).toBe('Birthday');
	});

	it('keeps one free note for the family, with who wrote it', () => {
		const note = () => getWeekView(db, TODAY).familyNote;
		expect(note()).toBeNull();
		run({ type: 'set_family_note', note: '\n\n  - [ ] choose a meal for Fri  \n' }, lies);
		expect(note()).toMatchObject({ text: '  - [ ] choose a meal for Fri', by: 'Lies', byId: lies });
		// the same text again changes nothing
		run({ type: 'set_family_note', note: '  - [ ] choose a meal for Fri' });
		expect(note()).toMatchObject({ by: 'Lies' });
		run({ type: 'set_family_note', note: '  - [x] choose a meal for Fri' });
		expect(note()).toMatchObject({ text: '  - [x] choose a meal for Fri', by: null });
		run({ type: 'set_family_note', note: '  ' });
		expect(note()).toBeNull();
		const logged = db.select().from(events).where(eq(events.type, 'family_note_set')).all();
		expect(logged.map((e) => e.payload)).toEqual([
			{ note: '  - [ ] choose a meal for Fri', from: null },
			{ note: '  - [x] choose a meal for Fri', from: '  - [ ] choose a meal for Fri' },
			{ note: null, from: '  - [x] choose a meal for Fri' }
		]);
		expect(
			parseMutation({ id: 'family-note-1', type: 'set_family_note', note: 'x'.repeat(2001) })
		).toBe('invalid note');
	});

	it('validates a day note', () => {
		const base = { id: 'day-note-1', type: 'set_day_note', date: '2026-12-04' };
		expect(parseMutation({ ...base, note: null })).toEqual({ ...base, note: null });
		expect(parseMutation({ ...base, note: 'x'.repeat(201) })).toBe('invalid note');
		expect(parseMutation({ ...base })).toBe('invalid note');
		expect(parseMutation({ ...base, date: '2026-13-01', note: 'x' })).toBe('invalid date');
	});

	it('continues into next week once the last day shown has a meal', () => {
		const dates = (): string[] => getWeekView(db, TODAY).days.map((d) => d.date);
		plan({ title: 'Soep', date: '2026-12-03' });
		expect(dates()).toHaveLength(7);
		// earlier days may still be free
		plan({ title: 'Pizza', date: '2026-12-06' });
		expect(dates().slice(6)).toEqual(['2026-12-06', '2026-12-07']);
		plan({ title: 'Curry', date: '2026-12-07' });
		const week = getWeekView(db, TODAY);
		expect(week.days.map((d) => d.date).slice(7)).toEqual(['2026-12-07', '2026-12-08']);
		expect(week.days[7].meals.map((m) => m.title)).toEqual(['Curry']);
	});

	it('shows every day up to a meal planned later than this week', () => {
		plan({ title: 'Curry', date: '2026-12-09' });
		let week = getWeekView(db, TODAY);
		expect(week.days.map((d) => d.date).slice(6)).toEqual([
			'2026-12-06',
			'2026-12-07',
			'2026-12-08',
			'2026-12-09',
			'2026-12-10'
		]);
		expect(week.days.at(-2)!.meals.map((m) => m.title)).toEqual(['Curry']);
		plan({ title: 'Kerstdiner', date: '2026-12-24' });
		week = getWeekView(db, TODAY);
		expect(week.days.at(-1)).toMatchObject({ date: '2026-12-24' });
		expect(week.days.at(-1)!.meals.map((m) => m.title)).toEqual(['Kerstdiner']);
	});

	it('does not show one-off meals (no date) on the week', () => {
		plan({ recipeId: curry });
		expect(getWeekView(db, TODAY).days.flatMap((d) => d.meals)).toEqual([]);
	});

	it('carries unmarked meals from earlier weeks over as "Nog te maken"', () => {
		const old = plan({ title: 'Lasagne', date: '2026-11-27' });
		plan({ title: 'Soep', date: '2026-11-26' });
		run({ type: 'mark_meal', mealId: old, status: 'made' });
		expect(getWeekView(db, TODAY).carryOver.map((m) => m.title)).toEqual(['Soep']);
	});

	it('marks made / not made and back', () => {
		const id = plan({ title: 'Pizza', date: TODAY });
		run({ type: 'mark_meal', mealId: id, status: 'made' });
		expect(getWeekView(db, TODAY).days[2].meals[0].status).toBe('made');
		expect(db.select().from(meals).get()?.statusAt).not.toBeNull();
		run({ type: 'mark_meal', mealId: id, status: 'planned' });
		expect(db.select().from(meals).get()).toMatchObject({ status: 'planned', statusAt: null });
	});

	it('moves meals between days and to a position within a day', () => {
		const a = plan({ title: 'A', date: '2026-12-01' });
		const b = plan({ title: 'B', date: '2026-12-01' });
		const c = plan({ title: 'C', date: '2026-12-03' });
		run({ type: 'move_meal', mealId: c, date: '2026-12-01', position: 0 });
		expect(getWeekView(db, TODAY).days[1].meals.map((m) => m.title)).toEqual(['C', 'A', 'B']);
		run({ type: 'move_meal', mealId: a, date: '2026-12-05' });
		expect(getWeekView(db, TODAY).days[5].meals.map((m) => m.title)).toEqual(['A']);
		expect(b).toBeGreaterThan(0);
	});

	it('removes a meal and its check decisions', () => {
		const id = plan({ recipeId: curry, date: TODAY });
		run({ type: 'check', listId: weekly, mealIds: [id], decisions: [] });
		run({ type: 'remove_meal', mealId: id });
		expect(getWeekView(db, TODAY).days[2].meals).toEqual([]);
		expect(getCheckView(db, weekly).meals).toEqual([]);
	});

	it('unlinks list entries from a removed meal; the next meal does not take them over', () => {
		const id = plan({ recipeId: curry, date: TODAY });
		const kip = db.select().from(items).where(eq(items.name, 'Kippendijen')).get()!.id;
		run(
			{
				type: 'check',
				listId: weekly,
				mealIds: [id],
				decisions: [{ itemId: kip, decision: 'buy' }]
			},
			lies
		);
		run({ type: 'remove_meal', mealId: id });
		const next = plan({ title: 'Taart', date: TODAY });
		expect(next).not.toBe(id);
		const entry = getListView(db).entries.find((e) => e.itemId === kip)!;
		expect(entry.meals).toEqual([]);
		expect(entry.mealIds).toEqual([]);
		expect(entry.addedBy).toEqual(['Lies']);
	});

	it('feeds planned recipes into the check screen and the pending summary', () => {
		plan({ recipeId: curry, date: '2026-12-03' }, lies);
		plan({ title: 'Pizza-avond', date: '2026-12-04' });
		expect(pendingCheckSummary(db, weekly)).toMatchObject({
			meals: [{ title: 'Kipcurry', addedBy: 'Lies' }],
			items: 2
		});
	});

	it('suggests recipes not made for 3+ weeks, longest ago first, not when already planned', () => {
		const pasta = saveRecipe(
			db,
			{ memberId: null },
			{ name: 'Pasta', servings: 2, instructions: null, ingredients: [] }
		);
		const soep = saveRecipe(
			db,
			{ memberId: null },
			{ name: 'Soep', servings: 2, instructions: null, ingredients: [] }
		);
		const made = (recipeId: number, date: string) =>
			run({ type: 'mark_meal', mealId: plan({ recipeId, date }), status: 'made' });
		made(curry, '2026-10-28'); // 5 weeks
		made(pasta, '2026-11-11'); // 3 weeks
		made(soep, '2026-11-25'); // 1 week: too recent
		expect(getWeekView(db, TODAY).suggestions).toEqual([
			{ recipeId: curry, name: 'Kipcurry', weeks: 5, reason: { kind: 'weeks' }, usualDay: null },
			{ recipeId: pasta, name: 'Pasta', weeks: 3, reason: { kind: 'weeks' }, usualDay: null }
		]);
		plan({ recipeId: curry, date: '2026-12-05' });
		expect(getWeekView(db, TODAY).suggestions.map((s) => s.name)).toEqual(['Pasta']);
	});
});

describe('linking a recipe to a free-text meal', () => {
	it('keeps the day, position and who added it; the ingredients wait to be checked', () => {
		const pizza = plan({ title: 'Pizza-avond', date: '2026-12-04' }, lies);
		plan({ title: 'Restjes', date: '2026-12-04' });
		expect(pendingCheckSummary(db, weekly)).toBeNull();

		run({ type: 'link_meal_recipe', mealId: pizza, recipeId: curry }, lies);
		const day = getWeekView(db, TODAY).days[4];
		expect(day.meals[0]).toMatchObject({
			id: pizza,
			title: 'Kipcurry',
			recipeId: curry,
			addedBy: 'Lies',
			ingredientCount: 2,
			toCheck: 2
		});
		expect(day.meals[1].title).toBe('Restjes');
		expect(pendingCheckSummary(db, weekly)).toMatchObject({ items: 2 });
		expect(getCheckView(db, weekly).meals.map((m) => m.id)).toEqual([pizza]);
		const event = db.select().from(events).where(eq(events.type, 'meal_recipe_linked')).get();
		expect(event).toMatchObject({
			mealId: pizza,
			memberId: lies,
			payload: { recipeId: curry, from: 'Pizza-avond', title: 'Kipcurry' }
		});
	});

	it('refuses a meal that already has another recipe, and archived recipes', () => {
		const meal = plan({ recipeId: curry, date: '2026-12-01' });
		const other = saveRecipe(
			db,
			{ memberId: null },
			{ name: 'Soep', servings: 2, instructions: null, ingredients: [] }
		);
		expect(() => run({ type: 'link_meal_recipe', mealId: meal, recipeId: other })).toThrow(
			'meal already has a recipe'
		);
		// the same recipe again is fine
		expect(() => run({ type: 'link_meal_recipe', mealId: meal, recipeId: curry })).not.toThrow();

		const free = plan({ title: 'Iets', date: '2026-12-02' });
		db.update(recipes)
			.set({ archivedAt: '2026-12-01T00:00:00Z' })
			.where(eq(recipes.id, other))
			.run();
		expect(() => run({ type: 'link_meal_recipe', mealId: free, recipeId: other })).toThrow(
			'recipe not found'
		);
		expect(parseMutation({ id: 'abcdefgh', type: 'link_meal_recipe', mealId: 1 })).toBe(
			'invalid recipeId'
		);
	});
});

describe('meal mutation validation', () => {
	it('accepts recipes or titles with an optional date', () => {
		expect(
			parseMutation({ id: 'abcdefgh', type: 'plan_meal', title: 'Pizza', date: '2026-12-04' })
		).toMatchObject({
			title: 'Pizza',
			date: '2026-12-04'
		});
		expect(parseMutation({ id: 'abcdefgh', type: 'plan_meal', recipeId: 3 })).toMatchObject({
			date: null
		});
		expect(parseMutation({ id: 'abcdefgh', type: 'plan_meal' })).toBe('recipe or title needed');
		expect(
			parseMutation({ id: 'abcdefgh', type: 'plan_meal', title: 'x', date: '2026-02-30' })
		).toBe('invalid date');
		expect(parseMutation({ id: 'abcdefgh', type: 'mark_meal', mealId: 1, status: 'eaten' })).toBe(
			'invalid status'
		);
	});
});

describe('leftover hint', () => {
	const recipe = (name: string, products: string[]) =>
		saveRecipe(
			db,
			{ memberId: null },
			{
				name,
				servings: 4,
				instructions: null,
				ingredients: products.map((p) => ({
					item: { name: p },
					qty: [{ value: 1, unit: null }],
					optional: false
				}))
			}
		);
	const itemId = (name: string) => db.select().from(items).where(eq(items.name, name)).get()!.id;

	it('shows a recipe using a fresh product once it is bought for a planned meal', () => {
		const soep = recipe('Tomatensoep', ['Tomaten', 'Selder', 'Uien']);
		const bolo = recipe('Bolognese', ['Gehakt', 'Selder', 'Uien']);
		const meal = plan({ recipeId: soep, date: '2026-12-03' });
		// not checked yet: nothing is bought
		expect(getWeekView(db, TODAY).leftover).toBeNull();

		run({
			type: 'check',
			listId: weekly,
			mealIds: [meal],
			decisions: [
				{ itemId: itemId('Tomaten'), decision: 'have' },
				{ itemId: itemId('Selder'), decision: 'buy' },
				{ itemId: itemId('Uien'), decision: 'buy' }
			]
		});
		expect(getWeekView(db, TODAY).leftover).toEqual({
			meal: { id: meal, title: 'Tomatensoep', date: '2026-12-03' },
			items: ['Selder'],
			recipe: { id: bolo, name: 'Bolognese' }
		});

		// planned already: no hint
		plan({ recipeId: bolo, date: '2026-12-05' });
		expect(getWeekView(db, TODAY).leftover).toBeNull();
	});
});

describe('menu days', () => {
	it('lists meals per day in the range, leaving skipped meals and other days out', () => {
		plan({ recipeId: curry, date: '2026-12-02' });
		plan({ title: 'Pizza-avond', date: '2026-12-04' });
		plan({ title: 'Restjes', date: '2026-12-04' });
		const skipped = plan({ title: 'Frietjes', date: '2026-12-05' });
		run({ type: 'mark_meal', mealId: skipped, status: 'skipped' });
		plan({ title: 'Te vroeg', date: '2026-12-01' });
		plan({ title: 'Te laat', date: '2026-12-16' });
		expect(menuDays(db, TODAY, 14)).toEqual({
			'2026-12-02': ['Kipcurry'],
			'2026-12-04': ['Pizza-avond', 'Restjes']
		});
	});
});

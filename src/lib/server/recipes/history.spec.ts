import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseMutation, type Mutation } from '../../mutations';
import type { RecipeInput } from '../../recipes';
import { migrateDb, openDb, type Db } from '../db/client';
import { events, members } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation, type Actor } from '../list/mutations';
import { recipeHistory } from './history';
import { listRecipes, saveRecipe } from './recipes';

let db: Db;
let actor: Actor;
let n = 0;
const run = (m: Record<string, unknown>) =>
	applyMutation(db, actor, { id: `history-test-${++n}`, ...m } as Mutation);

const soup: RecipeInput = {
	name: 'Tomatensoep',
	servings: 4,
	instructions: null,
	ingredients: [{ item: { name: 'Tomaten' }, qty: [{ value: 6, unit: null }], optional: false }]
};

function meal(recipeId: number, date: string, status: 'planned' | 'made' | 'skipped') {
	const { mealId } = run({ type: 'plan_meal', recipeId, date }) as { mealId: number };
	if (status !== 'planned') run({ type: 'mark_meal', mealId, status });
}

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	const memberId = db.insert(members).values({ name: 'Lies' }).returning().get().id;
	actor = { memberId };
});

describe('recipeHistory', () => {
	it('is empty for a recipe never planned (cold start)', () => {
		const id = saveRecipe(db, actor, soup);
		expect(recipeHistory(db, id, '2026-12-01')).toEqual({
			made: 0,
			lastMade: null,
			usualDay: null,
			nextPlanned: null,
			note: null
		});
		expect(listRecipes(db)[0].lastMade).toBeNull();
	});

	it('counts made meals only, finds the usual weekday and the next planned day', () => {
		const id = saveRecipe(db, actor, soup);
		// three Fridays and a Tuesday made, one skipped, one planned
		meal(id, '2026-11-06', 'made');
		meal(id, '2026-11-13', 'made');
		meal(id, '2026-11-17', 'made');
		meal(id, '2026-11-20', 'made');
		meal(id, '2026-11-27', 'skipped');
		meal(id, '2026-11-28', 'planned'); // in the past: not "next"
		meal(id, '2026-12-04', 'planned');
		const h = recipeHistory(db, id, '2026-12-01');
		expect(h).toMatchObject({
			made: 4,
			lastMade: '2026-11-20',
			usualDay: 5,
			nextPlanned: '2026-12-04'
		});
		expect(listRecipes(db)[0].lastMade).toBe('2026-11-20');
	});
});

describe('Volgende keer', () => {
	it('keeps a note with who wrote it, logged; empty clears it', () => {
		const id = saveRecipe(db, actor, soup);
		run({ type: 'set_recipe_note', recipeId: id, note: '  Minder zout  ' });
		run({ type: 'set_recipe_note', recipeId: id, note: 'Minder zout' }); // no change, no event
		const note = recipeHistory(db, id, '2026-12-01').note;
		expect(note).toMatchObject({ text: 'Minder zout', by: 'Lies' });
		expect(note?.at).toBeTruthy();

		// saving the recipe keeps the note
		saveRecipe(db, actor, { ...soup, id, name: 'Tomatensoep met balletjes' });
		expect(recipeHistory(db, id, '2026-12-01').note?.text).toBe('Minder zout');

		run({ type: 'set_recipe_note', recipeId: id, note: '   ' });
		expect(recipeHistory(db, id, '2026-12-01').note).toBeNull();
		const logged = db.select().from(events).where(eq(events.type, 'recipe_note_set')).all();
		expect(logged.map((e) => e.payload)).toEqual([
			{ recipeId: id, note: 'Minder zout', from: null },
			{ recipeId: id, note: null, from: 'Minder zout' }
		]);
	});

	it('refuses notes that are too long, not text, or for unknown recipes', () => {
		const base = { id: 'note-test-1', type: 'set_recipe_note', recipeId: 1 };
		expect(parseMutation({ ...base, note: 'x'.repeat(501) })).toBe('invalid note');
		expect(parseMutation({ ...base, note: 5 })).toBe('invalid note');
		expect(parseMutation({ ...base, note: null })).toMatchObject({ note: null });
		expect(() => run({ type: 'set_recipe_note', recipeId: 999, note: 'x' })).toThrow(
			'recipe not found'
		);
	});
});

describe('stars', () => {
	it('keeps 1–5 stars through a save, logged; null clears them', () => {
		const id = saveRecipe(db, actor, soup);
		expect(listRecipes(db)[0].stars).toBeNull();
		run({ type: 'set_recipe_stars', recipeId: id, stars: 4 });
		run({ type: 'set_recipe_stars', recipeId: id, stars: 4 }); // no change, no event
		saveRecipe(db, actor, { ...soup, id, name: 'Tomatensoep met balletjes' });
		expect(listRecipes(db)[0].stars).toBe(4);
		run({ type: 'set_recipe_stars', recipeId: id, stars: null });
		expect(listRecipes(db)[0].stars).toBeNull();
		const logged = db.select().from(events).where(eq(events.type, 'recipe_stars_set')).all();
		expect(logged.map((e) => e.payload)).toEqual([
			{ recipeId: id, stars: 4, from: null },
			{ recipeId: id, stars: null, from: 4 }
		]);
	});

	it('refuses anything but a whole 1–5 or null, and unknown recipes', () => {
		const base = { id: 'stars-test-1', type: 'set_recipe_stars', recipeId: 1 };
		for (const stars of [0, 6, 2.5, '3', undefined])
			expect(parseMutation({ ...base, stars })).toBe('invalid stars');
		expect(parseMutation({ ...base, stars: null })).toMatchObject({ stars: null });
		expect(parseMutation({ ...base, stars: 5 })).toMatchObject({ stars: 5 });
		expect(() => run({ type: 'set_recipe_stars', recipeId: 999, stars: 3 })).toThrow(
			'recipe not found'
		);
	});
});

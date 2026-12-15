import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Mutation } from '../../mutations';
import { migrateDb, openDb, type Db } from '../db/client';
import { expiries, items, lists } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation } from '../list/mutations';
import { getListView } from '../list/queries';
import { saveRecipe } from '../recipes/recipes';
import { mealExpiry, pruneExpiries, suggestMove } from './expiry';
import { getWeekView } from './week';

describe('mealExpiry', () => {
	it('picks the earliest use-by date and flags it late', () => {
		expect(
			mealExpiry('2026-12-03', [
				{ name: 'Gehakt', date: '2026-12-02', kind: 'use_by' },
				{ name: 'Kip', date: '2026-12-04', kind: 'use_by' },
				{ name: 'Basilicum', date: '2026-12-01', kind: 'best_before' }
			])
		).toEqual({ itemName: 'Gehakt', date: '2026-12-02', kind: 'use_by', late: true });
	});

	it('falls back to best-before, which never warns', () => {
		expect(
			mealExpiry('2026-12-05', [{ name: 'Basilicum', date: '2026-12-01', kind: 'best_before' }])
		).toEqual({ itemName: 'Basilicum', date: '2026-12-01', kind: 'best_before', late: false });
	});

	it('is not late on the use-by day itself', () => {
		expect(
			mealExpiry('2026-12-02', [{ name: 'Gehakt', date: '2026-12-02', kind: 'use_by' }])?.late
		).toBe(false);
	});

	it('is null without dates', () => {
		expect(mealExpiry('2026-12-02', [])).toBeNull();
	});
});

describe('suggestMove', () => {
	const days = [
		{ date: '2026-11-30', mealCount: 1 },
		{ date: '2026-12-01', mealCount: 0 },
		{ date: '2026-12-02', mealCount: 0 },
		{ date: '2026-12-03', mealCount: 1 }
	];
	it('suggests the latest free day on or before the use-by date, not in the past', () => {
		expect(suggestMove('2026-12-02', '2026-11-30', days)).toBe('2026-12-02');
		expect(suggestMove('2026-12-01', '2026-11-30', days)).toBe('2026-12-01');
		expect(suggestMove('2026-12-02', '2026-12-03', days)).toBeNull();
		expect(suggestMove('2026-11-30', '2026-11-30', days)).toBeNull();
	});
});

describe('expiry dates end to end', () => {
	let db: Db;
	let n = 0;
	type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
	const run = (m: DistributiveOmit<Mutation, 'id'>) =>
		applyMutation(db, { memberId: null }, { id: `expiry-test-${++n}`, ...m });
	const TODAY = '2026-11-30';
	let tacos: number;
	let gehakt: number;

	beforeEach(() => {
		db = openDb(':memory:');
		migrateDb(db);
		seed(db, 'nl');
		tacos = saveRecipe(
			db,
			{ memberId: null },
			{
				name: 'Tacos',
				servings: 4,
				instructions: null,
				ingredients: [
					{ item: { name: 'Gehakt' }, qty: [], optional: false },
					{ item: { name: 'Tortillas' }, qty: [], optional: false }
				]
			}
		);
		gehakt = db.select().from(items).where(eq(items.name, 'Gehakt')).get()!.id;
	});

	const plan = (date: string) =>
		(run({ type: 'plan_meal', recipeId: tacos, date }) as { mealId: number }).mealId;

	it('warns when a meal is planned after the use-by date and suggests a day', () => {
		plan('2026-12-03'); // Thursday
		run({ type: 'plan_meal', title: 'Pizza', date: '2026-12-01' });
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-12-02', kind: 'use_by' });
		const week = getWeekView(db, TODAY);
		expect(week.days[3].meals[0].expiry).toEqual({
			itemName: 'Gehakt',
			date: '2026-12-02',
			kind: 'use_by',
			late: true
		});
		expect(week.moveSuggestion).toMatchObject({
			title: 'Tacos',
			itemName: 'Gehakt',
			date: '2026-12-02'
		});
		expect(week.days[3].meals[0].ingredients).toEqual([
			expect.objectContaining({
				itemId: gehakt,
				name: 'Gehakt',
				date: '2026-12-02',
				kind: 'use_by',
				extra: false
			}),
			expect.objectContaining({ name: 'Tortillas', date: null })
		]);
	});

	it('does not suggest a day whose meal is already made', () => {
		plan('2026-12-03'); // Thursday, after the use-by date
		const pizza = (
			run({ type: 'plan_meal', title: 'Pizza', date: '2026-12-02' }) as { mealId: number }
		).mealId;
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-12-02', kind: 'use_by' });
		run({ type: 'mark_meal', mealId: pizza, status: 'made' });
		expect(getWeekView(db, TODAY).moveSuggestion).toMatchObject({ date: '2026-12-01' });
		run({ type: 'mark_meal', mealId: pizza, status: 'skipped' });
		expect(getWeekView(db, TODAY).moveSuggestion).toMatchObject({ date: '2026-12-02' });
	});

	it('keeps one date per product; null clears it', () => {
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-12-02', kind: 'use_by' });
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-12-05', kind: 'best_before' });
		expect(db.select().from(expiries).all()).toEqual([
			expect.objectContaining({ date: '2026-12-05', kind: 'best_before' })
		]);
		run({ type: 'set_expiry', itemId: gehakt, date: null, kind: 'use_by' });
		expect(db.select().from(expiries).all()).toEqual([]);
	});

	it('clears dates when the meal is made, unless another planned meal needs the product', () => {
		const a = plan('2026-11-30');
		const b = plan('2026-12-04');
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-12-05', kind: 'use_by' });
		run({ type: 'mark_meal', mealId: a, status: 'made' });
		expect(db.select().from(expiries).all()).toHaveLength(1);
		run({ type: 'mark_meal', mealId: b, status: 'skipped' });
		expect(db.select().from(expiries).all()).toHaveLength(0);
	});

	it('dates any product for a meal, also a free-text one, and warns about it', () => {
		const pizza = (
			run({ type: 'plan_meal', title: 'Pizza-avond', date: '2026-12-04' }) as {
				mealId: number;
			}
		).mealId;
		run({
			type: 'set_expiry',
			name: 'Mozzarella',
			date: '2026-12-02',
			kind: 'use_by',
			mealId: pizza
		});
		const week = getWeekView(db, TODAY);
		const meal = week.days[4].meals[0];
		expect(meal.ingredients).toEqual([
			expect.objectContaining({ name: 'Mozzarella', date: '2026-12-02', extra: true })
		]);
		expect(meal.expiry).toMatchObject({ itemName: 'Mozzarella', late: true });
		expect(week.moveSuggestion).toMatchObject({ title: 'Pizza-avond', date: '2026-12-02' });
		// still listed under "Houdbaar"
		expect(week.perishables.map((p) => p.name)).toEqual(['Mozzarella']);
	});

	it('adds a product dated for a recipe meal next to its ingredients, once', () => {
		const meal = plan('2026-12-03');
		run({
			type: 'set_expiry',
			name: 'Zure room',
			date: '2026-12-05',
			kind: 'use_by',
			mealId: meal
		});
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-12-04', kind: 'use_by', mealId: meal });
		const ingredients = getWeekView(db, TODAY).days[3].meals[0].ingredients;
		expect(ingredients.map((i) => [i.name, i.extra])).toEqual([
			['Gehakt', false],
			['Tortillas', false],
			['Zure room', true]
		]);
	});

	it('clears the dates set for a meal when it is made; removing the meal keeps the date', () => {
		const pizza = (
			run({ type: 'plan_meal', title: 'Pizza-avond', date: '2026-12-04' }) as {
				mealId: number;
			}
		).mealId;
		const restjes = (
			run({ type: 'plan_meal', title: 'Restjes', date: '2026-12-05' }) as {
				mealId: number;
			}
		).mealId;
		run({
			type: 'set_expiry',
			name: 'Mozzarella',
			date: '2026-12-06',
			kind: 'use_by',
			mealId: pizza
		});
		run({ type: 'set_expiry', name: 'Rijst', date: '2026-12-06', kind: 'use_by', mealId: restjes });
		run({ type: 'mark_meal', mealId: pizza, status: 'made' });
		expect(
			db
				.select()
				.from(expiries)
				.all()
				.map((e) => e.mealId)
		).toEqual([restjes]);
		run({ type: 'remove_meal', mealId: restjes });
		expect(db.select().from(expiries).all()).toEqual([
			expect.objectContaining({ mealId: null, date: '2026-12-06' })
		]);
	});

	it('drops dates from before this week at rollover', () => {
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-11-25', kind: 'use_by' });
		db.transaction((tx) => pruneExpiries(tx, '2026-11-30'));
		expect(db.select().from(expiries).all()).toEqual([]);
	});

	it('tells shop mode which products were dated before, and their current date', () => {
		const weekly = db.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
		run({ type: 'add', listId: weekly, item: { id: gehakt }, qty: [] });
		expect(getListView(db).entries[0]).toMatchObject({ expiry: null, datedBefore: null });
		run({ type: 'set_expiry', itemId: gehakt, date: '2026-12-02', kind: 'use_by' });
		expect(getListView(db).entries[0]).toMatchObject({
			expiry: { date: '2026-12-02', kind: 'use_by' },
			datedBefore: 'use_by'
		});
		run({ type: 'set_expiry', itemId: gehakt, date: null, kind: 'use_by' });
		expect(getListView(db).entries[0]).toMatchObject({ expiry: null, datedBefore: 'use_by' });
	});
});

describe('perishables on the week', () => {
	it('lists every dated product soonest first, also ones not in any meal, created by name', () => {
		const db = openDb(':memory:');
		migrateDb(db);
		seed(db, 'nl');
		let n = 0;
		const run = (m: Record<string, unknown>) =>
			applyMutation(db, { memberId: null }, { id: `perishable-${++n}`, ...m } as Mutation);
		run({ type: 'set_expiry', name: 'tiramisu', date: '2026-12-03', kind: 'use_by' });
		run({ type: 'set_expiry', name: 'Yoghurt', date: '2026-12-01', kind: 'best_before' });
		expect(getWeekView(db, '2026-11-30').perishables).toEqual([
			expect.objectContaining({ name: 'Yoghurt', date: '2026-12-01', kind: 'best_before' }),
			expect.objectContaining({ name: 'Tiramisu', date: '2026-12-03', kind: 'use_by' })
		]);
	});
});

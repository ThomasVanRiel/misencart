import { describe, expect, it } from 'vitest';
import type { IsoDate } from '../../week';
import { isFresh } from './categories';
import { leftoverHint, type Bought, type Candidate } from './overlap';

const today: IsoDate = '2026-12-01';
const buy = (mealId: number, itemId: number, itemName: string, fresh = true): Bought => ({
	mealId,
	title: mealId === 1 ? 'Tomatensoep' : 'Wraps',
	date: mealId === 1 ? '2026-12-02' : '2026-12-04',
	itemId,
	itemName,
	fresh
});
const recipe = (
	recipeId: number,
	name: string,
	itemIds: number[],
	made = 0,
	lastMade: IsoDate | null = null
): Candidate => ({
	recipeId,
	name,
	itemIds,
	made,
	lastMade
});

describe('isFresh', () => {
	it('is produce, herbs and fresh dairy that do not keep', () => {
		for (const n of [
			'Selder',
			'Prei',
			'Koriander',
			'Room',
			'Mozzarella',
			'Platte kaas',
			'Spinazie'
		])
			expect(isFresh(n), n).toBe(true);
		for (const n of [
			'Uien',
			'Look',
			'Aardappelen',
			'Citroen',
			'Kaas',
			'Eieren',
			'Rijst',
			'Kippendijen',
			'Pasta'
		])
			expect(isFresh(n), n).toBe(false);
	});

	it('knows the English names too', () => {
		for (const n of ['Celery', 'Leek', 'Coriander', 'Cream', 'Mozzarella', 'Spinach', 'Eggplant'])
			expect(isFresh(n), n).toBe(true);
		for (const n of ['Onions', 'Garlic', 'Potatoes', 'Lemons', 'Cheddar', 'Eggs', 'Rice', 'Pasta'])
			expect(isFresh(n), n).toBe(false);
	});
});

describe('leftoverHint', () => {
	it('is null when nothing fresh is bought', () => {
		expect(leftoverHint([], [recipe(10, 'Bolognese', [1])], today, new Set())).toBeNull();
		expect(
			leftoverHint([buy(1, 1, 'Rijst', false)], [recipe(10, 'Risotto', [1])], today, new Set())
		).toBeNull();
	});

	it('picks the recipe sharing the most fresh products of one meal', () => {
		const bought = [
			buy(1, 1, 'Selder'),
			buy(1, 2, 'Prei'),
			buy(1, 3, 'Uien', false),
			buy(2, 4, 'Koriander')
		];
		const hint = leftoverHint(
			bought,
			[
				recipe(10, 'Bolognese', [1, 3], 5),
				recipe(11, 'Groentesoep', [1, 2]),
				recipe(12, 'Curry', [4], 9)
			],
			today,
			new Set()
		);
		expect(hint).toEqual({
			meal: { id: 1, title: 'Tomatensoep', date: '2026-12-02' },
			items: ['Selder', 'Prei'],
			recipe: { id: 11, name: 'Groentesoep' }
		});
	});

	it('breaks ties by how often a recipe was made, then by name', () => {
		const bought = [buy(1, 1, 'Selder')];
		expect(
			leftoverHint(
				bought,
				[recipe(11, 'Zuppa', [1], 1), recipe(10, 'Bolognese', [1], 4)],
				today,
				new Set()
			)?.recipe.name
		).toBe('Bolognese');
		expect(
			leftoverHint(
				bought,
				[recipe(11, 'Zuppa', [1]), recipe(10, 'Bolognese', [1])],
				today,
				new Set()
			)?.recipe.name
		).toBe('Bolognese');
	});

	it('skips planned recipes, recipes made this week, and products already used twice', () => {
		const candidates = [recipe(10, 'Bolognese', [1], 3, '2026-11-28'), recipe(11, 'Soep', [1])];
		expect(leftoverHint([buy(1, 1, 'Selder')], candidates, today, new Set([11]))).toBeNull();
		expect(
			leftoverHint(
				[buy(1, 1, 'Selder'), buy(2, 1, 'Selder')],
				[recipe(12, 'Stoof', [1])],
				today,
				new Set()
			)
		).toBeNull();
	});
});

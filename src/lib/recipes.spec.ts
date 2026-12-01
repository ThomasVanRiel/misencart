import { describe, expect, it } from 'vitest';
import { sortRecipes } from './recipes';

const r = (
	name: string,
	minutes: number | null,
	lastMade: string | null,
	stars: number | null = null
) => ({ name, minutes, lastMade, stars });
// the server's order: often picked first
const list = [
	r('Lasagne', 90, '2026-10-02', 5),
	r('Wraps', null, '2026-11-27', 3),
	r('Curry', 30, null),
	r('appeltaart', 60, '2026-11-27', 5),
	r('Soep', 30, '2026-06-01')
];
const names = (l: typeof list) => l.map((x) => x.name);

describe('sortRecipes', () => {
	it('keeps the given order for "usual"', () => {
		expect(sortRecipes(list, 'usual', 'nl')).toBe(list);
	});

	it('sorts by name, ignoring case', () => {
		expect(names(sortRecipes(list, 'name', 'nl'))).toEqual([
			'appeltaart',
			'Curry',
			'Lasagne',
			'Soep',
			'Wraps'
		]);
	});

	it('puts the quickest first and recipes without a time last', () => {
		expect(names(sortRecipes(list, 'time', 'nl'))).toEqual([
			'Curry',
			'Soep',
			'appeltaart',
			'Lasagne',
			'Wraps'
		]);
	});

	it('puts the most recently made first, never made last, ties by name', () => {
		expect(names(sortRecipes(list, 'lastMade', 'nl'))).toEqual([
			'appeltaart',
			'Wraps',
			'Lasagne',
			'Soep',
			'Curry'
		]);
	});

	it('puts the most stars first, recipes without stars last, ties by name', () => {
		expect(names(sortRecipes(list, 'stars', 'nl'))).toEqual([
			'appeltaart',
			'Lasagne',
			'Wraps',
			'Curry',
			'Soep'
		]);
	});

	it('does not change the input', () => {
		const before = names(list);
		sortRecipes(list, 'name', 'nl');
		expect(names(list)).toEqual(before);
	});
});

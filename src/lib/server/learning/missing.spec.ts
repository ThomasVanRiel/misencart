import { describe, expect, it } from 'vitest';
import { missingCategories } from './missing';

const DAIRY = 1;
const BREAD = 2;
const FROZEN = 3;
const ORDER = [DAIRY, BREAD, FROZEN];
/** a trip of ticks in these categories, padded to a normal size with uncategorised products */
const trip = (...cats: number[]): (number | null)[] => [
	...cats,
	...Array<null>(Math.max(0, 4 - cats.length)).fill(null)
];

describe('missingCategories', () => {
	it('names categories bought on most trips that nothing on the list is in', () => {
		const trips = [trip(DAIRY, BREAD), trip(DAIRY, BREAD), trip(DAIRY), trip(DAIRY, FROZEN)];
		expect(missingCategories(trips, new Set(), ORDER)).toEqual([DAIRY]);
		// bread on 2 of 4 trips: not usual
		expect(missingCategories(trips, new Set([DAIRY]), ORDER)).toEqual([]);
	});

	it('says nothing before 3 trips (cold start)', () => {
		expect(missingCategories([trip(DAIRY), trip(DAIRY)], new Set(), ORDER)).toEqual([]);
		expect(missingCategories([], new Set(), ORDER)).toEqual([]);
	});

	it('ignores top-up trips with only a few ticks', () => {
		const topUps = [[BREAD], [BREAD], [BREAD, DAIRY]];
		expect(missingCategories(topUps, new Set(), ORDER)).toEqual([]);
		const trips = [[BREAD], trip(DAIRY), trip(DAIRY), trip(DAIRY)];
		expect(missingCategories(trips, new Set(), ORDER)).toEqual([DAIRY]);
	});

	it('only looks at the last 6 trips', () => {
		const recent = Array.from({ length: 6 }, () => trip(DAIRY));
		const old = Array.from({ length: 10 }, () => trip(FROZEN));
		expect(missingCategories([...recent, ...old], new Set(), ORDER)).toEqual([DAIRY]);
	});

	it('counts a category once per trip, however many products were in it', () => {
		const trips = [trip(DAIRY, DAIRY, DAIRY, DAIRY), trip(BREAD), trip(BREAD), trip(BREAD, DAIRY)];
		// dairy on 2 of 4 trips
		expect(missingCategories(trips, new Set(), ORDER)).toEqual([BREAD]);
	});

	it("follows the family's category order and skips removed categories", () => {
		const trips = Array.from({ length: 3 }, () => trip(FROZEN, BREAD, DAIRY, 99));
		expect(missingCategories(trips, new Set(), [FROZEN, DAIRY, BREAD])).toEqual([
			FROZEN,
			DAIRY,
			BREAD
		]);
	});

	it('names at most 3', () => {
		const trips = Array.from({ length: 3 }, () => trip(1, 2, 3, 4, 5));
		expect(missingCategories(trips, new Set(), [1, 2, 3, 4, 5])).toEqual([1, 2, 3]);
	});
});

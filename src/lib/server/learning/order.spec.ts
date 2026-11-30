import { describe, expect, it } from 'vitest';
import { ORDER_ALPHA } from './config';
import {
	estimatePosition,
	finalTicks,
	isBatchTrip,
	learnTrip,
	observe,
	type OrderStats,
	type Tick
} from './order';

const MIN = 60_000;
/** ticks for item ids at the given minutes */
const trip = (...pairs: [number, number][]): Tick[] =>
	pairs.map(([itemId, m]) => ({ itemId, at: m * MIN }));

describe('finalTicks', () => {
	it('keeps the last tick of items still ticked, in time order', () => {
		expect(
			finalTicks([
				{ itemId: 1, at: 5, ticked: true },
				{ itemId: 2, at: 1, ticked: true },
				{ itemId: 1, at: 7, ticked: false }, // unticked: not bought after all
				{ itemId: 3, at: 3, ticked: true },
				{ itemId: 3, at: 9, ticked: false },
				{ itemId: 3, at: 10, ticked: true } // ticked again later: the last tick counts
			])
		).toEqual([
			{ itemId: 2, at: 1 },
			{ itemId: 3, at: 10 }
		]);
	});
});

describe('isBatchTrip', () => {
	it('discards trips with fewer than 3 ticks', () => {
		expect(isBatchTrip(trip([1, 0], [2, 5]))).toBe(true);
	});

	it('discards trips where most ticks fall within one minute', () => {
		// ticked everything at the checkout
		expect(isBatchTrip(trip([1, 0], [2, 10], [3, 20.1], [4, 20.2], [5, 20.3]))).toBe(true);
	});

	it('keeps a normal walk through the shop', () => {
		expect(isBatchTrip(trip([1, 0], [2, 2], [3, 4], [4, 6], [5, 9]))).toBe(false);
	});

	it('keeps a trip where exactly half falls in one minute', () => {
		expect(isBatchTrip(trip([1, 0], [2, 0.5], [3, 5], [4, 10]))).toBe(false);
	});
});

describe('observe', () => {
	it('gives rank / (n − 1) positions', () => {
		expect(observe(trip([1, 0], [2, 2], [3, 4])).map((o) => o.p)).toEqual([0, 0.5, 1]);
	});

	it('marks boundaries at gaps longer than 2.5 × the median gap', () => {
		// gaps: 1, 1, 6, 1 → median 1 → boundary before item 4
		const o = observe(trip([1, 0], [2, 1], [3, 2], [4, 8], [5, 9]));
		expect(o.map((x) => x.boundaryBefore)).toEqual([false, false, false, true, false]);
	});
});

describe('learnTrip', () => {
	it('places new items at their observed position', () => {
		const { stats, used } = learnTrip(new Map(), trip([1, 0], [2, 2], [3, 4]));
		expect(used).toBe(true);
		expect(stats.get(2)).toEqual({ pos: 0.5, weight: 1, gap: 0 });
	});

	it('moves known items by an exponentially weighted average', () => {
		const before: OrderStats = new Map([[1, { pos: 0, weight: 3, gap: 0 }]]);
		const { stats } = learnTrip(before, trip([2, 0], [3, 2], [1, 4]));
		expect(stats.get(1)!.pos).toBeCloseTo(ORDER_ALPHA * 1);
		expect(stats.get(1)!.weight).toBe(4);
	});

	it('picks up a layout change within a few trips', () => {
		let stats: OrderStats = new Map([[1, { pos: 0.1, weight: 10, gap: 0 }]]);
		// the shop moved item 1 to the end
		for (let i = 0; i < 4; i++) stats = learnTrip(stats, trip([2, 0], [3, 2], [1, 4])).stats;
		expect(stats.get(1)!.pos).toBeGreaterThan(0.8);
	});

	it('ignores batch-ticked trips', () => {
		const before: OrderStats = new Map([[1, { pos: 0.2, weight: 1, gap: 0 }]]);
		const result = learnTrip(before, trip([1, 0], [2, 0.1], [3, 0.2]));
		expect(result.used).toBe(false);
		expect(result.stats).toBe(before);
	});

	it('does not mutate the input', () => {
		const before: OrderStats = new Map();
		learnTrip(before, trip([1, 0], [2, 2], [3, 4]));
		expect(before.size).toBe(0);
	});
});

describe('estimatePosition', () => {
	it('uses a placed item sharing a word ("rode uien" → Uien)', () => {
		expect(estimatePosition('Rode uien', [{ name: 'Uien', pos: 0.33 }])).toBe(0.33);
	});

	it('falls back to the category seed', () => {
		expect(estimatePosition('Tomaten', [])).toBeLessThan(0.2);
		expect(estimatePosition('Halfvolle melk', [])).toBeCloseTo(0.7);
		expect(estimatePosition('Diepvriespizza', [])).toBeGreaterThan(0.8);
		expect(estimatePosition('Wc-papier', [])).toBeGreaterThan(0.8);
	});

	it('defaults to the middle', () => {
		expect(estimatePosition('Graanrepen', [])).toBe(0.6); // "graanreep" stem: snacks
		expect(estimatePosition('Xyzzy', [])).toBe(0.5);
	});
});

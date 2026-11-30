import { describe, expect, it } from 'vitest';
import type { Qty } from '../../quantity';
import { usualQty } from './usual';

const n = (value: number): Qty => [{ value, unit: null }];
const g = (value: number): Qty => [{ value, unit: 'g' }];

describe('usualQty', () => {
	it('picks the most frequent amount', () => {
		expect(usualQty([n(2), n(1), n(2), n(2)])).toEqual(n(2));
		expect(usualQty([g(500), n(1), g(500)])).toEqual(g(500));
	});

	it('needs at least two purchases with that amount', () => {
		expect(usualQty([n(2), n(3)])).toBeNull();
		expect(usualQty([n(2)])).toBeNull();
	});

	it('ignores purchases without an amount', () => {
		expect(usualQty([[], [], n(2), [], n(2)])).toEqual(n(2));
		expect(usualQty([[], [], []])).toBeNull();
	});

	it('only looks at the last 10 purchases', () => {
		const old = [n(6), n(6), n(6)];
		const recent = Array.from({ length: 10 }, (_, i) => (i % 3 === 0 ? n(2) : n(i + 10)));
		expect(usualQty([...old, ...recent])).toEqual(n(2));
	});

	it('breaks ties by the most recent', () => {
		expect(usualQty([n(1), n(2), n(1), n(2)])).toEqual(n(2));
	});

	it('handles no purchases (cold start)', () => {
		expect(usualQty([])).toBeNull();
	});
});

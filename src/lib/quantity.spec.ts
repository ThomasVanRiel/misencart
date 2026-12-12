import { describe, expect, it } from 'vitest';
import { formatQty, isQty, mergeQty } from './quantity';
import { setLocaleSource } from './i18n/index.ts';

// these cases check the Dutch (Flemish) formats
setLocaleSource(() => 'nl');

describe('mergeQty', () => {
	it('adds counts', () => {
		expect(mergeQty([{ value: 6, unit: null }], [{ value: 2, unit: null }])).toEqual([
			{ value: 8, unit: null }
		]);
	});

	it('adds the same unit', () => {
		expect(mergeQty([{ value: 600, unit: 'g' }], [{ value: 400, unit: 'g' }])).toEqual([
			{ value: 1000, unit: 'g' }
		]);
	});

	it('adds related units (g/kg, ml/l), keeping the larger unit', () => {
		expect(mergeQty([{ value: 1, unit: 'kg' }], [{ value: 500, unit: 'g' }])).toEqual([
			{ value: 1.5, unit: 'kg' }
		]);
		expect(mergeQty([{ value: 600, unit: 'g' }], [{ value: 1, unit: 'kg' }])).toEqual([
			{ value: 1.6, unit: 'kg' }
		]);
		expect(mergeQty([{ value: 250, unit: 'ml' }], [{ value: 0.5, unit: 'l' }])).toEqual([
			{ value: 0.75, unit: 'l' }
		]);
		expect(mergeQty([{ value: 600, unit: 'g' }], [{ value: 400, unit: 'g' }])).toEqual([
			{ value: 1000, unit: 'g' }
		]);
	});

	it('keeps different units side by side', () => {
		expect(mergeQty([{ value: 600, unit: 'g' }], [{ value: 1, unit: 'pak' }])).toEqual([
			{ value: 600, unit: 'g' },
			{ value: 1, unit: 'pak' }
		]);
	});

	it('treats an unspecified amount as "no change"', () => {
		expect(mergeQty([{ value: 6, unit: null }], [])).toEqual([{ value: 6, unit: null }]);
		expect(mergeQty([], [{ value: 2, unit: null }])).toEqual([{ value: 2, unit: null }]);
		expect(mergeQty([], [])).toEqual([]);
	});

	it('avoids float noise', () => {
		expect(mergeQty([{ value: 0.1, unit: 'l' }], [{ value: 0.2, unit: 'l' }])).toEqual([
			{ value: 0.3, unit: 'l' }
		]);
	});

	it('does not mutate its inputs', () => {
		const base = [{ value: 1, unit: null }];
		mergeQty(base, [{ value: 1, unit: null }]);
		expect(base).toEqual([{ value: 1, unit: null }]);
	});
});

describe('formatQty', () => {
	it('formats counts, units and mixes with Flemish decimals', () => {
		expect(formatQty([{ value: 4, unit: null }])).toBe('×4');
		expect(formatQty([{ value: 600, unit: 'g' }])).toBe('600 g');
		expect(formatQty([{ value: 1.5, unit: 'kg' }])).toBe('1,5 kg');
		expect(
			formatQty([
				{ value: 600, unit: 'g' },
				{ value: 1, unit: 'pak' }
			])
		).toBe('600 g + 1 pak');
		expect(formatQty([])).toBe('');
	});
});

describe('isQty', () => {
	it('accepts valid quantities', () => {
		expect(isQty([])).toBe(true);
		expect(
			isQty([
				{ value: 2, unit: null },
				{ value: 1, unit: 'pak' }
			])
		).toBe(true);
	});

	it('rejects junk', () => {
		expect(isQty(null)).toBe(false);
		expect(isQty([{ value: 0, unit: null }])).toBe(false);
		expect(isQty([{ value: 2, unit: 'cup' }])).toBe(false);
		expect(isQty([{ value: Infinity, unit: null }])).toBe(false);
		expect(isQty([{ value: '2', unit: null }])).toBe(false);
	});
});

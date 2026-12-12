import { describe, expect, it } from 'vitest';
import { qtyToText, relativeTime, segments, shortWeekday } from './format';
import { setLocaleSource } from './i18n/index.ts';

// these cases check the Dutch (Flemish) formats
setLocaleSource(() => 'nl');

describe('relativeTime', () => {
	const now = new Date(2026, 10, 30, 10, 0);
	const daysAgo = (n: number) => new Date(2026, 10, 30 - n, 18, 0).toISOString();

	it('uses calendar days', () => {
		expect(relativeTime(daysAgo(0), now)).toBe('vandaag');
		expect(relativeTime(daysAgo(1), now)).toBe('gisteren');
		expect(relativeTime(daysAgo(3), now)).toBe('3 dagen geleden');
		expect(relativeTime(daysAgo(13), now)).toBe('13 dagen geleden');
	});

	it('switches to weeks and months', () => {
		expect(relativeTime(daysAgo(14), now)).toBe('2 weken geleden');
		expect(relativeTime(daysAgo(21), now)).toBe('3 weken geleden');
		expect(relativeTime(daysAgo(60), now)).toBe('2 maanden geleden');
	});

	it('treats future timestamps (clock skew) as today', () => {
		expect(relativeTime(daysAgo(-1), now)).toBe('vandaag');
	});
});

describe('qtyToText', () => {
	it('formats for editing', () => {
		expect(qtyToText([])).toBe('');
		expect(qtyToText([{ value: 2, unit: null }])).toBe('2');
		expect(
			qtyToText([
				{ value: 1.5, unit: 'kg' },
				{ value: 1, unit: 'pak' }
			])
		).toBe('1,5 kg + 1 pak');
	});
});

describe('segments', () => {
	it('splits around highlight ranges', () => {
		expect(segments('Kerstomaatjes', [[4, 10]])).toEqual([
			{ text: 'Kers', hit: false },
			{ text: 'tomaat', hit: true },
			{ text: 'jes', hit: false }
		]);
		expect(segments('Melk', [])).toEqual([{ text: 'Melk', hit: false }]);
	});
});

describe('shortWeekday', () => {
	it('gives Dutch two-letter days', () => {
		expect(shortWeekday(new Date(2026, 10, 30, 12).toISOString())).toBe('ma');
		expect(shortWeekday(new Date(2026, 11, 6, 12).toISOString())).toBe('zo');
	});
});

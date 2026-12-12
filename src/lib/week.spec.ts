import { describe, expect, it } from 'vitest';
import {
	dayOrDate,
	addDays,
	dayMonth,
	dayShort,
	daysBetween,
	isIsoDate,
	isoWeek,
	mondayOf,
	toIsoDate,
	weekDays,
	weekRange
} from './week';
import { setLocaleSource } from './i18n/index.ts';

// these cases check the Dutch (Flemish) formats
setLocaleSource(() => 'nl');

describe('week arithmetic', () => {
	it('finds the Monday of a week', () => {
		expect(mondayOf('2026-11-30')).toBe('2026-11-30'); // a Monday
		expect(mondayOf('2026-12-06')).toBe('2026-11-30'); // Sunday belongs to the same week
		expect(mondayOf('2026-12-07')).toBe('2026-12-07');
	});

	it('adds days across months, years and DST changes', () => {
		expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // DST starts 29 March in Belgium
		expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
	});

	it('lists the seven days', () => {
		expect(weekDays('2026-11-30')).toEqual([
			'2026-11-30',
			'2026-12-01',
			'2026-12-02',
			'2026-12-03',
			'2026-12-04',
			'2026-12-05',
			'2026-12-06'
		]);
	});

	it('computes ISO week numbers', () => {
		expect(isoWeek('2026-11-30')).toBe(49);
		expect(isoWeek('2026-01-01')).toBe(1);
		expect(isoWeek('2027-01-01')).toBe(53); // 2026 has 53 weeks
		expect(isoWeek('2027-01-04')).toBe(1);
	});

	it('counts days between dates', () => {
		expect(daysBetween('2026-11-30', '2026-12-02')).toBe(2);
		expect(daysBetween('2026-12-02', '2026-11-30')).toBe(-2);
	});

	it('validates dates', () => {
		expect(isIsoDate('2026-11-30')).toBe(true);
		expect(isIsoDate('2026-02-30')).toBe(false);
		expect(isIsoDate('30-11-2026')).toBe(false);
		expect(isIsoDate(20261130)).toBe(false);
	});

	it('formats in Dutch', () => {
		expect(dayShort('2026-12-01')).toBe('di');
		expect(dayMonth('2026-12-01')).toBe('1/12');
		expect(weekRange('2026-11-30')).toBe('30 nov – 6 dec');
		expect(toIsoDate(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30');
	});

	it('shows a weekday within a week of today, else the date', () => {
		expect(dayOrDate('2026-12-05', '2026-12-05')).toBe('za');
		expect(dayOrDate('2026-12-11', '2026-12-05')).toBe('vr');
		expect(dayOrDate('2026-12-12', '2026-12-05')).toBe('12 dec');
		expect(dayOrDate('2026-12-19', '2026-12-05')).toBe('19 dec');
		expect(dayOrDate('2026-11-29', '2026-12-05')).toBe('zo');
		expect(dayOrDate('2026-11-28', '2026-12-05')).toBe('28 nov');
	});
});

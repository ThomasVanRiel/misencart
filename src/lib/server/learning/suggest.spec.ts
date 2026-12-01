import { describe, expect, it } from 'vitest';
import { addDays, planDay, type IsoDate } from '../../week';
import { inSeason, rhythmDays, suggestMeals } from './suggest';

const today: IsoDate = '2026-12-01'; // a Tuesday
const ago = (days: number) => addDays(today, -days);
const recipe = (recipeId: number, name: string, made: IsoDate[]) => ({ recipeId, name, made });

describe('rhythmDays', () => {
	it('is the median gap, once there are three dates', () => {
		expect(rhythmDays([ago(0), ago(14)])).toBeNull();
		expect(rhythmDays([ago(0), ago(14), ago(28), ago(70)])).toBe(14);
		// same day twice counts once
		expect(rhythmDays([ago(0), ago(0), ago(7)])).toBeNull();
	});
});

describe('inSeason', () => {
	it('is around today in an earlier year, wrapping around New Year', () => {
		expect(inSeason(['2025-11-20'], today)).toBe(true);
		expect(inSeason(['2025-10-01'], today)).toBe(false);
		// recent dates are not "last year"
		expect(inSeason([ago(10)], today)).toBe(false);
		expect(inSeason(['2025-12-28'], '2027-01-05')).toBe(true);
	});
});

describe('suggestMeals', () => {
	it('is empty without history (cold start)', () => {
		expect(suggestMeals([], today)).toEqual([]);
		expect(suggestMeals([recipe(1, 'Soep', [])], today)).toEqual([]);
	});

	it('never suggests what was made in the last two weeks, planned or in the future', () => {
		const r = [
			recipe(1, 'Soep', [ago(10), '2025-12-01']),
			recipe(2, 'Curry', [ago(40)]),
			recipe(3, 'Wraps', [addDays(today, 3)])
		];
		expect(suggestMeals(r, today, new Set([2]))).toEqual([]);
	});

	it('without a rhythm: after three weeks, saying how long ago', () => {
		const [s, ...rest] = suggestMeals(
			[recipe(1, 'Curry', [ago(25)]), recipe(2, 'Wraps', [ago(18)])],
			today
		);
		expect(rest).toEqual([]);
		expect(s).toMatchObject({ recipeId: 1, weeks: 3, reason: { kind: 'weeks' } });
	});

	it('with a rhythm: only once late against it, and late ones go first', () => {
		const weekly = recipe(1, 'Pasta', [ago(14), ago(21), ago(28), ago(35)]);
		const monthly = recipe(2, 'Lasagne', [ago(21), ago(49), ago(77)]);
		const once = recipe(3, 'Tajine', [ago(60)]);
		const out = suggestMeals([monthly, once, weekly], today);
		// lasagne (every 4 weeks, 3 weeks ago) isn't late yet
		expect(out.map((s) => s.name)).toEqual(['Pasta', 'Tajine']);
		expect(out[0].reason).toEqual({ kind: 'rhythm', every: 1 });
	});

	it('puts this time of year first, with season as the reason', () => {
		const stoof = recipe(1, 'Stoofvlees', ['2025-11-25', ago(200)]);
		const curry = recipe(2, 'Curry', [ago(100)]);
		const out = suggestMeals([curry, stoof], today);
		expect(out.map((s) => s.name)).toEqual(['Stoofvlees', 'Curry']);
		expect(out[0].reason).toEqual({ kind: 'season' });
	});

	it('carries the usual weekday', () => {
		const fridays = ['2026-11-13', '2026-11-06', '2026-10-30', '2026-10-23'] as IsoDate[];
		const [s] = suggestMeals([recipe(1, 'Pizza', fridays)], today);
		expect(s.usualDay).toBe(5);
	});
});

describe('planDay', () => {
	const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(
		(date) => ({ date: date, free: date !== '2026-12-03' })
	);
	it('picks the usual weekday when it is ahead and free, else the fallback', () => {
		expect(planDay(5, days, today, '2026-12-02')).toBe('2026-12-04');
		expect(planDay(4, days, today, '2026-12-02')).toBe('2026-12-02'); // Thursday taken
		expect(planDay(1, days, today, '2026-12-02')).toBe('2026-12-02'); // Monday is past
		expect(planDay(null, days, today, '2026-12-02')).toBe('2026-12-02');
	});
});

import { describe, expect, it } from 'vitest';
import { addDays, type IsoDate } from '../../week';
import { usualWeekday } from './habit';

// 2026-11-27 is a Friday
const today: IsoDate = '2026-12-01';
const friday = (weeksBack: number) => addDays('2026-11-27', -7 * weeksBack);

describe('usualWeekday', () => {
	it('finds the weekday holding at least half of the recent dates', () => {
		expect(usualWeekday([friday(0), friday(1), friday(3), '2026-11-17'], today)).toBe(5);
	});

	it('needs a few dates before calling it a habit (cold start)', () => {
		expect(usualWeekday([], today)).toBeNull();
		expect(usualWeekday([friday(0), friday(1)], today)).toBeNull();
	});

	it('is null without a clear weekday', () => {
		// fri, tue, wed, thu: no weekday reaches half
		expect(usualWeekday([friday(0), '2026-11-17', '2026-11-11', '2026-11-05'], today)).toBeNull();
		// a tie at the top
		expect(usualWeekday([friday(0), friday(1), '2026-11-17', '2026-11-10'], today)).toBeNull();
	});

	it('ignores dates older than a year and in the future', () => {
		const old = [friday(60), friday(61), friday(62)];
		expect(usualWeekday(old, today)).toBeNull();
		expect(usualWeekday([...old, friday(0), '2026-12-04', '2026-12-11'], today)).toBeNull();
	});
});

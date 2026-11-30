import { describe, expect, it } from 'vitest';
import { regularScore } from './regulars';

const now = new Date('2026-11-30T12:00:00Z');
const weeksAgo = (w: number, extraDays = 0) =>
	new Date(now.getTime() - (w * 7 + extraDays) * 86_400_000);

describe('regularScore', () => {
	it('is the share of the last 8 weeks with a purchase', () => {
		expect(
			regularScore([weeksAgo(0), weeksAgo(1), weeksAgo(2), weeksAgo(3), weeksAgo(5)], now)
		).toBe(5 / 8);
	});

	it('counts a week once, however often it was bought', () => {
		expect(regularScore([weeksAgo(0), weeksAgo(0, 1), weeksAgo(0, 2)], now)).toBe(1 / 8);
	});

	it('ignores purchases older than 8 weeks and in the future', () => {
		expect(regularScore([weeksAgo(8), weeksAgo(20), new Date(now.getTime() + 1000)], now)).toBe(0);
	});

	it('is 0 without purchases (cold start)', () => {
		expect(regularScore([], now)).toBe(0);
	});
});

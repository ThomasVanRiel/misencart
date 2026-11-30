import { describe, expect, it } from 'vitest';
import { initialDecision, skipStats, type Decision } from './skip';

const d = (s: string): Decision[] => [...s].map((c) => (c === 'h' ? 'have' : 'buy'));

describe('skipStats', () => {
	it('counts the share of "have" in the last 10 decisions', () => {
		expect(skipStats(d('hhhhhhhhhb'))).toEqual({ rate: 0.9, n: 10, have: 9 });
		// only the latest 10 count: older "buy"s fall out
		expect(skipStats(d('bbbbbhhhhhhhhhh'))).toEqual({ rate: 1, n: 10, have: 10 });
	});

	it('handles no history (cold start)', () => {
		expect(skipStats([])).toEqual({ rate: 0, n: 0, have: 0 });
	});
});

describe('initialDecision', () => {
	const stats = (s: string) => skipStats(d(s));

	it('starts optional lines unticked, whatever the history', () => {
		expect(initialDecision({ optional: true, stats: stats('bbbbb'), isStaple: false })).toEqual({
			decision: 'have',
			reason: { kind: 'optional' }
		});
	});

	it('starts usually-skipped products unticked, with the reason', () => {
		expect(
			initialDecision({ optional: false, stats: stats('hhhhhhhhhb'), isStaple: false })
		).toEqual({
			decision: 'have',
			reason: { kind: 'skipped', have: 9, n: 10 }
		});
	});

	it('uses the threshold of 0.6', () => {
		expect(
			initialDecision({ optional: false, stats: stats('hhhbb'), isStaple: false }).decision
		).toBe('have');
		expect(
			initialDecision({ optional: false, stats: stats('hhbbb'), isStaple: false }).decision
		).toBe('buy');
	});

	it('needs 3 decisions before trusting the rate', () => {
		expect(initialDecision({ optional: false, stats: stats('hh'), isStaple: false }).decision).toBe(
			'buy'
		);
	});

	it('cold start: staples start unticked until there is enough history', () => {
		expect(initialDecision({ optional: false, stats: stats(''), isStaple: true })).toEqual({
			decision: 'have',
			reason: { kind: 'staple' }
		});
		// history overrides the seed: this household keeps running out of rice
		expect(initialDecision({ optional: false, stats: stats('bbb'), isStaple: true }).decision).toBe(
			'buy'
		);
	});
});

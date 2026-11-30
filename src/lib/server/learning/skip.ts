import { SKIP_MIN_DECISIONS, SKIP_RATE_THRESHOLD, SKIP_WINDOW } from './config';

export type Decision = 'buy' | 'have';

export interface SkipStats {
	/** share of "have" among the last SKIP_WINDOW decisions */
	rate: number;
	/** decisions counted (≤ SKIP_WINDOW) */
	n: number;
	/** how many of those were "have" */
	have: number;
}

/** `decisions` oldest first. */
export function skipStats(decisions: Decision[]): SkipStats {
	const recent = decisions.slice(-SKIP_WINDOW);
	const have = recent.filter((d) => d === 'have').length;
	return { rate: recent.length ? have / recent.length : 0, n: recent.length, have };
}

export type CheckReason =
	| { kind: 'optional' }
	| { kind: 'skipped'; have: number; n: number }
	| { kind: 'staple' }
	| { kind: 'default' };

/**
 * Should an ingredient start ticked ("Te kopen") or unticked ("Wellicht in huis")?
 * - optional recipe lines always start unticked;
 * - with enough history, unticked when the skip rate reaches the threshold;
 * - cold start: pantry staples start unticked, everything else ticked.
 */
export function initialDecision(input: {
	optional: boolean;
	stats: SkipStats;
	isStaple: boolean;
}): { decision: Decision; reason: CheckReason } {
	const { optional, stats, isStaple } = input;
	if (optional) return { decision: 'have', reason: { kind: 'optional' } };
	if (stats.n >= SKIP_MIN_DECISIONS) {
		return stats.rate >= SKIP_RATE_THRESHOLD
			? { decision: 'have', reason: { kind: 'skipped', have: stats.have, n: stats.n } }
			: { decision: 'buy', reason: { kind: 'default' } };
	}
	if (isStaple) return { decision: 'have', reason: { kind: 'staple' } };
	return { decision: 'buy', reason: { kind: 'default' } };
}

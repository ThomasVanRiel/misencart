import { REGULAR_WEEKS } from './config';

const WEEK = 7 * 86_400_000;

/**
 * Share of the last REGULAR_WEEKS weeks (rolling, counted back from `now`) in which the item
 * was bought at least once. Several purchases in one week count once.
 */
export function regularScore(purchases: Date[], now: Date): number {
	const weeks = new Set<number>();
	for (const at of purchases) {
		const age = now.getTime() - at.getTime();
		if (age < 0 || age >= REGULAR_WEEKS * WEEK) continue;
		weeks.add(Math.floor(age / WEEK));
	}
	return weeks.size / REGULAR_WEEKS;
}

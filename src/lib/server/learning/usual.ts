import type { Qty } from '../../quantity';
import { USUAL_MIN_COUNT, USUAL_WINDOW } from './config';

/**
 * The amount usually bought: most frequent non-empty amount among the last purchases
 * (oldest first), if it occurred often enough. Ties go to the most recent.
 */
export function usualQty(purchases: Qty[]): Qty | null {
	const recent = purchases.slice(-USUAL_WINDOW).filter((q) => q.length > 0);
	const counts = new Map<string, { qty: Qty; n: number; last: number }>();
	recent.forEach((qty, i) => {
		const key = JSON.stringify(qty);
		const c = counts.get(key) ?? { qty, n: 0, last: 0 };
		c.n++;
		c.last = i;
		counts.set(key, c);
	});
	const best = [...counts.values()].sort((a, b) => b.n - a.n || b.last - a.last)[0];
	return best && best.n >= USUAL_MIN_COUNT ? best.qty : null;
}

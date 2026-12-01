/**
 * Leftover hint (DATA_MODEL.md "Leftover hint"): a fresh product bought for one planned meal
 * that another recipe also uses. "Nog selder over na de soep? Bolognese gebruikt dat ook."
 * Pure; the week view gathers what was bought and which recipes use what.
 */
import { daysBetween, type IsoDate } from '../../week';
import { OVERLAP_MIN_DAYS } from './config';

export interface Bought {
	mealId: number;
	title: string;
	date: IsoDate | null;
	itemId: number;
	itemName: string;
	/** likely half left over: fresh by its group (`isFresh`) or it has a date */
	fresh: boolean;
}

export interface Candidate {
	recipeId: number;
	name: string;
	/** non-optional products, sub-recipes included */
	itemIds: number[];
	lastMade: IsoDate | null;
	made: number;
}

export interface OverlapHint {
	meal: { id: number; title: string; date: IsoDate | null };
	/** at most two, as bought for that meal */
	items: string[];
	recipe: { id: number; name: string };
}

/**
 * The one recipe sharing the most fresh products with what's bought for a single planned meal.
 * A product bought for two planned meals is already used twice and doesn't count. Never a
 * recipe in `exclude` (planned already) or made in the last OVERLAP_MIN_DAYS. Ties: the recipe
 * made most often, then by name.
 */
export function leftoverHint(
	bought: Bought[],
	candidates: Candidate[],
	today: IsoDate,
	exclude: ReadonlySet<number>
): OverlapHint | null {
	const meals = new Map<number, Set<number>>();
	for (const b of bought) {
		if (!meals.has(b.itemId)) meals.set(b.itemId, new Set());
		meals.get(b.itemId)!.add(b.mealId);
	}
	const fresh = bought
		.filter((b) => b.fresh && meals.get(b.itemId)!.size === 1)
		.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.mealId - b.mealId);
	if (!fresh.length) return null;

	let best: { c: Candidate; shared: Bought[] } | null = null;
	for (const c of candidates) {
		if (exclude.has(c.recipeId)) continue;
		if (c.lastMade && daysBetween(c.lastMade, today) < OVERLAP_MIN_DAYS) continue;
		const uses = new Set(c.itemIds);
		const hits = fresh.filter((b) => uses.has(b.itemId));
		if (!hits.length) continue;
		// the products of one meal: the earliest meal it overlaps with
		const shared = hits.filter((b) => b.mealId === hits[0].mealId);
		if (
			!best ||
			shared.length > best.shared.length ||
			(shared.length === best.shared.length &&
				(c.made > best.c.made ||
					(c.made === best.c.made && c.name.localeCompare(best.c.name, 'nl') < 0)))
		)
			best = { c, shared };
	}
	if (!best) return null;
	const first = best.shared[0];
	return {
		meal: { id: first.mealId, title: first.title, date: first.date },
		items: best.shared.slice(0, 2).map((b) => b.itemName),
		recipe: { id: best.c.recipeId, name: best.c.name }
	};
}

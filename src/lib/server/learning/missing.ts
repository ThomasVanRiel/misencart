import {
	MISSING_MAX,
	MISSING_MIN_TICKS,
	MISSING_MIN_TRIPS,
	MISSING_SHARE,
	MISSING_TRIPS
} from './config';

/**
 * Categories usually bought on a list that nothing on it is in now ("Nog niets uit Zuivel"),
 * so a missing group stands out before leaving for the shop.
 *
 * `trips`: the category of each product ticked per trip (null = none), most recent first.
 * A category is usual when it was bought in at least MISSING_SHARE of the last MISSING_TRIPS
 * trips with MISSING_MIN_TICKS ticks or more. Returned in the order of `order` (the family's
 * category order), at most MISSING_MAX.
 */
export function missingCategories(
	trips: readonly (readonly (number | null)[])[],
	onList: ReadonlySet<number>,
	order: readonly number[]
): number[] {
	const counted = trips.filter((t) => t.length >= MISSING_MIN_TICKS).slice(0, MISSING_TRIPS);
	if (counted.length < MISSING_MIN_TRIPS) return [];
	const seen = new Map<number, number>();
	for (const trip of counted) {
		for (const id of new Set(trip)) if (id !== null) seen.set(id, (seen.get(id) ?? 0) + 1);
	}
	return order
		.filter((id) => !onList.has(id) && (seen.get(id) ?? 0) / counted.length >= MISSING_SHARE)
		.slice(0, MISSING_MAX);
}

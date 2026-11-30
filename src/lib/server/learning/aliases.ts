import { normalizeName } from '../../normalize';
import { ALIAS_MIN_LENGTH, ALIAS_PICKS_NEEDED, ALIAS_PICKS_NEEDED_CONFIRMED } from './config';

/** Payload of a `search_pick` event. */
export interface SearchPick {
	query: string;
	itemId: number;
	/** how the query matched the picked item; 'suggested' = picked via "Bedoel je …?" */
	kind: 'prefix' | 'word' | 'substring' | 'typo' | 'subsequence' | 'suggested';
}

export interface KnownItem {
	id: number;
	normalizedName: string;
	normalizedAliases: string[];
}

export interface LearnedAlias {
	itemId: number;
	alias: string;
}

/**
 * Which search queries should become aliases, given all search picks so far.
 *
 * Rules:
 * - count picks per (normalized query, item); learn after ALIAS_PICKS_NEEDED picks,
 *   or ALIAS_PICKS_NEEDED_CONFIRMED when any pick was an explicit "Bedoel je …?" confirmation;
 * - skip short queries, and queries that are a prefix of the item's name (prefix search already
 *   finds those, e.g. "tom" for Tomaten);
 * - skip queries that already are a name or alias of any product;
 * - a query picked for several products is learned for the most-picked one only.
 */
export function learnAliases(picks: SearchPick[], items: KnownItem[]): LearnedAlias[] {
	const taken = new Set(items.flatMap((i) => [i.normalizedName, ...i.normalizedAliases]));
	const byId = new Map(items.map((i) => [i.id, i]));

	const counts = new Map<string, Map<number, { n: number; confirmed: boolean }>>();
	for (const pick of picks) {
		const q = normalizeName(pick.query);
		const perItem = counts.get(q) ?? new Map<number, { n: number; confirmed: boolean }>();
		const c = perItem.get(pick.itemId) ?? { n: 0, confirmed: false };
		c.n++;
		c.confirmed ||= pick.kind === 'suggested';
		perItem.set(pick.itemId, c);
		counts.set(q, perItem);
	}

	const learned: LearnedAlias[] = [];
	for (const [q, perItem] of counts) {
		if (q.length < ALIAS_MIN_LENGTH || taken.has(q)) continue;
		const [itemId, c] = [...perItem].sort((a, b) => b[1].n - a[1].n)[0];
		const item = byId.get(itemId);
		if (!item || item.normalizedName.startsWith(q)) continue;
		const needed = c.confirmed ? ALIAS_PICKS_NEEDED_CONFIRMED : ALIAS_PICKS_NEEDED;
		if (c.n >= needed) learned.push({ itemId, alias: q });
	}
	return learned;
}

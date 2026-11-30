/**
 * Client-side fuzzy search over products (and later recipes) with their aliases.
 * Matchers, best first: exact, prefix, word prefix, substring, typo (edit distance), subsequence.
 * All matching is on normalized text (lowercase, no accents).
 */
import { normalizeName } from './normalize';

export type MatchKind = 'exact' | 'prefix' | 'word' | 'substring' | 'typo' | 'subsequence';

export interface Searchable {
	id: number;
	name: string;
	aliases: string[];
	/** times added in the last 8 weeks */
	freq: number;
	/** ISO timestamp of the last time it was added, if ever */
	lastAddedAt: string | null;
}

export interface SearchResult<T extends Searchable> {
	item: T;
	kind: MatchKind;
	score: number;
	/** the name or alias that matched */
	matched: string;
	/** true when the match came from an alias rather than the name */
	viaAlias: boolean;
	/** [start, end) ranges in `item.name` to highlight; empty when matched via alias or typo */
	highlight: [number, number][];
}

const BASE: Record<MatchKind, number> = {
	exact: 1000,
	prefix: 900,
	word: 800,
	substring: 700,
	typo: 600,
	subsequence: 400
};

/** Allowed edits for a query of this length. */
export function maxTypos(length: number): number {
	if (length < 4) return 0;
	if (length <= 7) return 1;
	return 2;
}

/** Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions). */
export function editDistance(a: string, b: string, limit = Infinity): number {
	if (Math.abs(a.length - b.length) > limit) return limit + 1;
	const prev2 = new Array<number>(b.length + 1).fill(0);
	let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const cur = [i];
		let rowMin = i;
		for (let j = 1; j <= b.length; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
				d = Math.min(d, prev2[j - 2] + 1);
			}
			cur[j] = d;
			rowMin = Math.min(rowMin, d);
		}
		if (rowMin > limit) return limit + 1;
		prev2.splice(0, prev2.length, ...prev);
		prev = cur;
	}
	return prev[b.length];
}

/** Positions of `q`'s characters in `t`, in order, or null. Must start at a word start. */
function subsequence(q: string, t: string): number[] | null {
	const positions: number[] = [];
	let j = 0;
	for (let i = 0; i < t.length && j < q.length; i++) {
		if (t[i] === q[j]) {
			if (j === 0 && i > 0 && t[i - 1] !== ' ' && t[i - 1] !== '-') continue;
			positions.push(i);
			j++;
		}
	}
	return j === q.length ? positions : null;
}

function toRanges(positions: number[]): [number, number][] {
	const ranges: [number, number][] = [];
	for (const p of positions) {
		const last = ranges.at(-1);
		if (last && last[1] === p) last[1] = p + 1;
		else ranges.push([p, p + 1]);
	}
	return ranges;
}

interface Match {
	kind: MatchKind;
	score: number;
	positions: number[];
}

/** Score one normalized query against one normalized target. */
export function matchText(q: string, t: string): Match | null {
	if (!q || !t) return null;
	const span = (start: number, len: number) => Array.from({ length: len }, (_, i) => start + i);

	if (q === t) return { kind: 'exact', score: BASE.exact, positions: span(0, t.length) };
	if (t.startsWith(q)) {
		return {
			kind: 'prefix',
			score: BASE.prefix - (t.length - q.length),
			positions: span(0, q.length)
		};
	}
	const wordStart = t.search(new RegExp(`(?:^|[ -])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
	if (wordStart > 0) {
		const at = wordStart + 1;
		return {
			kind: 'word',
			score: BASE.word - (t.length - q.length),
			positions: span(at, q.length)
		};
	}
	const at = t.indexOf(q);
	if (at > 0 && q.length >= 3) {
		return { kind: 'substring', score: BASE.substring - at, positions: span(at, q.length) };
	}

	const limit = maxTypos(q.length);
	if (limit > 0) {
		// Whole name, each word, or the start of the name (still typing).
		const candidates = [t, ...t.split(/[ -]/), t.slice(0, q.length), t.slice(0, q.length + 1)];
		let best = Infinity;
		for (const c of candidates) best = Math.min(best, editDistance(q, c, limit));
		if (best <= limit) return { kind: 'typo', score: BASE.typo - 100 * best, positions: [] };
	}

	if (q.length >= 2) {
		const positions = subsequence(q, t);
		if (positions) {
			const spread = positions[positions.length - 1] - positions[0] + 1;
			return {
				kind: 'subsequence',
				score: BASE.subsequence + Math.round((100 * q.length) / spread),
				positions
			};
		}
	}
	return null;
}

function compare<T extends Searchable>(a: SearchResult<T>, b: SearchResult<T>): number {
	return (
		b.score - a.score ||
		b.item.freq - a.item.freq ||
		(b.item.lastAddedAt ?? '').localeCompare(a.item.lastAddedAt ?? '') ||
		a.item.name.length - b.item.name.length ||
		a.item.name.localeCompare(b.item.name, 'nl')
	);
}

/**
 * Prepared index: normalizes names and aliases once.
 * Rebuild when the catalog changes (it's small: hundreds of items).
 */
export function createIndex<T extends Searchable>(items: T[]) {
	const entries = items.map((item) => ({
		item,
		name: normalizeName(item.name),
		aliases: item.aliases.map(normalizeName)
	}));

	return {
		search(query: string, limit = 8): SearchResult<T>[] {
			const q = normalizeName(query);
			if (!q) return [];
			const results: SearchResult<T>[] = [];
			for (const e of entries) {
				let best: SearchResult<T> | null = null;
				const byName = matchText(q, e.name);
				if (byName) {
					best = {
						item: e.item,
						kind: byName.kind,
						score: byName.score,
						matched: e.item.name,
						viaAlias: false,
						// normalization keeps length for typical names, so positions map onto the display name
						highlight: e.name.length === e.item.name.length ? toRanges(byName.positions) : []
					};
				}
				e.aliases.forEach((alias, i) => {
					const m = matchText(q, alias);
					// aliases rank just below the same kind of match on the name
					if (m && (!best || m.score - 1 > best.score)) {
						best = {
							item: e.item,
							kind: m.kind,
							score: m.score - 1,
							matched: e.item.aliases[i],
							viaAlias: true,
							highlight: []
						};
					}
				});
				if (best) results.push(best);
			}
			return results.sort(compare).slice(0, limit);
		},

		/** Active item whose name or alias equals the query exactly (normalized). */
		exact(query: string): T | undefined {
			const q = normalizeName(query);
			return entries.find((e) => e.name === q || e.aliases.includes(q))?.item;
		}
	};
}

export type SearchIndex<T extends Searchable> = ReturnType<typeof createIndex<T>>;

/**
 * "Bedoel je …?": when someone is about to create a new product, the existing product
 * the query probably meant (a typo-level match), if any.
 */
export function didYouMean<T extends Searchable>(results: SearchResult<T>[]): T | undefined {
	if (results.some((r) => r.kind === 'exact')) return undefined;
	return results.find((r) => r.kind === 'typo' || r.kind === 'prefix')?.item;
}

/**
 * The result to use without asking (Enter, or each part of a multi-add).
 * Typos are fine; loose subsequence/substring matches are only used when nothing better exists
 * and the query is long enough to be deliberate.
 */
export function confidentMatch<T extends Searchable>(
	results: SearchResult<T>[]
): SearchResult<T> | undefined {
	const top = results[0];
	if (!top) return undefined;
	if (top.kind === 'exact' || top.kind === 'typo') return top;
	return undefined;
}

/**
 * Walking-order learning (DATA_MODEL.md "Walking order"). Pure functions over trip ticks.
 */
import { normalizeName } from '../../normalize';
import { seedPosition } from './categories';
import {
	BATCH_SHARE,
	BATCH_WINDOW_MS,
	GAP_FACTOR,
	MIN_TRIP_TICKS,
	ORDER_ALPHA,
	SHOP_FIT_BAD,
	SHOP_FIT_GOOD,
	SHOP_FIT_MARGIN,
	SHOP_FIT_MIN_COMMON
} from './config';

export interface Tick {
	itemId: number;
	/** epoch ms */
	at: number;
}

export interface OrderStat {
	/** 0 = entrance, 1 = checkout */
	pos: number;
	/** trips this item was observed in */
	weight: number;
	/** EWMA of "a boundary (pause) came right before this item" */
	gap: number;
}

export type OrderStats = Map<number, OrderStat>;

/**
 * The ticks that count for ordering: per item its last tick, for items still ticked at the end
 * of the trip, in time order. `events` are tick/untick in any order.
 */
export function finalTicks(events: { itemId: number; at: number; ticked: boolean }[]): Tick[] {
	const last = new Map<number, { at: number; ticked: boolean }>();
	for (const e of [...events].sort((a, b) => a.at - b.at)) last.set(e.itemId, e);
	return [...last]
		.filter(([, e]) => e.ticked)
		.map(([itemId, e]) => ({ itemId, at: e.at }))
		.sort((a, b) => a.at - b.at);
}

/** Batch-ticked (ticked at home or at the checkout) trips say nothing about the walking order. */
export function isBatchTrip(ticks: Tick[]): boolean {
	const n = ticks.length;
	if (n < MIN_TRIP_TICKS) return true;
	const times = ticks.map((t) => t.at).sort((a, b) => a - b);
	let start = 0;
	for (let end = 0; end < n; end++) {
		while (times[end] - times[start] > BATCH_WINDOW_MS) start++;
		if ((end - start + 1) / n > BATCH_SHARE) return true;
	}
	return false;
}

function median(values: number[]): number {
	const s = [...values].sort((a, b) => a - b);
	const mid = Math.floor(s.length / 2);
	return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Observed position (rank / (n − 1)) and whether a pause preceded each tick. */
export function observe(ticks: Tick[]): { itemId: number; p: number; boundaryBefore: boolean }[] {
	const n = ticks.length;
	const gaps = ticks.slice(1).map((t, i) => t.at - ticks[i].at);
	const threshold = gaps.length ? GAP_FACTOR * median(gaps) : Infinity;
	return ticks.map((t, i) => ({
		itemId: t.itemId,
		p: n > 1 ? i / (n - 1) : 0.5,
		boundaryBefore: i > 0 && gaps[i - 1] > threshold && gaps[i - 1] > 0
	}));
}

/** Fold one trip into the stats (returns a new map). Batch trips leave the stats unchanged. */
export function learnTrip(stats: OrderStats, ticks: Tick[]): { stats: OrderStats; used: boolean } {
	if (isBatchTrip(ticks)) return { stats, used: false };
	const next: OrderStats = new Map(stats);
	for (const o of observe(ticks)) {
		const prev = next.get(o.itemId);
		const gapObs = o.boundaryBefore ? 1 : 0;
		next.set(
			o.itemId,
			prev
				? {
						pos: prev.pos + ORDER_ALPHA * (o.p - prev.pos),
						weight: prev.weight + 1,
						gap: prev.gap + ORDER_ALPHA * (gapObs - prev.gap)
					}
				: { pos: o.p, weight: 1, gap: gapObs }
		);
	}
	return { stats: next, used: true };
}

const words = (name: string) =>
	normalizeName(name)
		.split(/[ -]/)
		.filter((w) => w.length >= 2);

/**
 * Position guess for an item that was never ticked on a trip:
 * (a) shares a word with a placed item ("rode uien" → Uien), else
 * (b) a category seed by word stem, else (c) the middle.
 */
export function estimatePosition(name: string, placed: { name: string; pos: number }[]): number {
	const own = words(name);
	for (const p of placed) {
		const theirs = words(p.name);
		if (
			own.some(
				(w) =>
					w.length >= 3 &&
					theirs.some(
						(t) =>
							t === w || (t.length >= 4 && w.startsWith(t)) || (w.length >= 4 && t.startsWith(w))
					)
			)
		)
			return p.pos;
	}
	return seedPosition(name) ?? 0.5;
}

/**
 * Cold start for a shop: positions for products it hasn't placed, taken from another shop's
 * order and mapped onto this one through the products both have placed (interpolating between
 * the nearest shared neighbours). With nothing shared the other shop's positions are used as they
 * are. Returns only the borrowed products.
 */
export function borrowPositions(
	target: Map<number, number>,
	source: Map<number, number>
): Map<number, number> {
	const shared = [...source]
		.filter(([id]) => target.has(id))
		.map(([id, q]) => ({ q, t: target.get(id)! }))
		.sort((a, b) => a.q - b.q);
	const result = new Map<number, number>();
	for (const [id, q] of source) {
		if (target.has(id)) continue;
		if (!shared.length) {
			result.set(id, q);
			continue;
		}
		const after = shared.findIndex((s) => s.q >= q);
		const lo = after === -1 ? shared[shared.length - 1] : after > 0 ? shared[after - 1] : null;
		const hi = after === -1 ? null : shared[after];
		let pos: number;
		if (lo && hi) pos = hi.q === lo.q ? lo.t : lo.t + ((q - lo.q) / (hi.q - lo.q)) * (hi.t - lo.t);
		else if (lo) pos = lo.t + (q - lo.q);
		else pos = hi!.t - (hi!.q - q);
		result.set(id, Math.min(1, Math.max(0, pos)));
	}
	return result;
}

/** Average ranks (ties share their mean rank), 0-based. */
function ranks(values: number[]): number[] {
	const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
	const result = new Array<number>(values.length);
	for (let start = 0; start < order.length;) {
		let end = start;
		while (end + 1 < order.length && order[end + 1].v === order[start].v) end++;
		for (let k = start; k <= end; k++) result[order[k].i] = (start + end) / 2;
		start = end + 1;
	}
	return result;
}

/**
 * How well a trip's tick order matches a shop's walking order: Spearman rank correlation over
 * the products the shop has placed (1 = same order, 0 = unrelated, −1 = reversed). Null when
 * fewer than SHOP_FIT_MIN_COMMON products are shared.
 */
export function shopFit(ticks: Tick[], stats: OrderStats): number | null {
	const shared = ticks.filter((t) => (stats.get(t.itemId)?.weight ?? 0) > 0);
	const n = shared.length;
	if (n < SHOP_FIT_MIN_COMMON) return null;
	const a = ranks(shared.map((t) => t.at));
	const b = ranks(shared.map((t) => stats.get(t.itemId)!.pos));
	const mean = (n - 1) / 2;
	let num = 0;
	let da = 0;
	let db = 0;
	for (let i = 0; i < n; i++) {
		num += (a[i] - mean) * (b[i] - mean);
		da += (a[i] - mean) ** 2;
		db += (b[i] - mean) ** 2;
	}
	return da && db ? num / Math.sqrt(da * db) : 0;
}

/**
 * The shop a trip more likely happened in, when the chosen one fits badly and another clearly
 * better; null otherwise (also for batch-ticked trips, which say nothing about order).
 */
export function suggestShop(
	ticks: Tick[],
	chosen: OrderStats,
	others: { id: number; stats: OrderStats }[]
): number | null {
	if (isBatchTrip(ticks)) return null;
	const own = shopFit(ticks, chosen);
	if (own === null || own >= SHOP_FIT_BAD) return null;
	let best: { id: number; fit: number } | null = null;
	for (const o of others) {
		const fit = shopFit(ticks, o.stats);
		if (fit !== null && (!best || fit > best.fit)) best = { id: o.id, fit };
	}
	return best && best.fit >= SHOP_FIT_GOOD && best.fit - own >= SHOP_FIT_MARGIN ? best.id : null;
}

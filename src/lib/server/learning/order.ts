/**
 * Walking-order learning (DATA_MODEL.md "Walking order"). Pure functions over trip ticks.
 */
import { normalizeName } from '../../normalize';
import { CATEGORY_SEED } from './categories';
import { BATCH_SHARE, BATCH_WINDOW_MS, GAP_FACTOR, MIN_TRIP_TICKS, ORDER_ALPHA } from './config';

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
	const n = normalizeName(name);
	let best: { pos: number; len: number } | null = null;
	for (const cat of CATEGORY_SEED) {
		for (const stem of cat.stems) {
			const hit =
				own.some((w) => w === stem || (stem.length >= 3 && w.startsWith(stem))) ||
				(stem.includes(' ') || stem.includes('-') ? n.includes(stem) : false);
			if (hit && (!best || stem.length > best.len)) best = { pos: cat.pos, len: stem.length };
		}
	}
	return best?.pos ?? 0.5;
}

/**
 * Swipes between the tabs (Week ← → Lijst ← → Recepten) and up from the tab bar to add.
 * Pure: the layout feeds it where a touch started and ended.
 */

export type Swipe = 'left' | 'right' | 'up';

/** A swipe travels at least this far... */
export const SWIPE_MIN_PX = 60;
/** ...mostly in one direction (this many times the other)... */
export const SWIPE_RATIO = 1.5;
/** ...and quickly: a slow drag is reading, not swiping. */
export const SWIPE_MAX_MS = 600;
/** Touches starting this close to the screen's side belong to the system's back gesture. */
export const EDGE_PX = 24;

export interface Touch {
	x: number;
	y: number;
	/** ms */
	at: number;
}

/**
 * Which swipe a touch was, if any. `fromTabBar`: it started on the tab bar, the only place
 * an upward swipe counts (anywhere else it's scrolling).
 */
export function classifySwipe(
	start: Touch,
	end: Touch,
	screenWidth: number,
	fromTabBar: boolean
): Swipe | null {
	const dx = end.x - start.x;
	const dy = end.y - start.y;
	if (end.at - start.at > SWIPE_MAX_MS) return null;
	if (fromTabBar && -dy >= SWIPE_MIN_PX * 0.7 && -dy >= Math.abs(dx) * SWIPE_RATIO) return 'up';
	if (start.x < EDGE_PX || start.x > screenWidth - EDGE_PX) return null;
	if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO) return null;
	return dx < 0 ? 'left' : 'right';
}

/** The tab a horizontal swipe leads to: left = the next one, right = the previous; none past the ends. */
export function swipeTarget<T>(tabs: readonly T[], current: T, swipe: 'left' | 'right'): T | null {
	const i = tabs.indexOf(current);
	if (i < 0) return null;
	return tabs[i + (swipe === 'left' ? 1 : -1)] ?? null;
}

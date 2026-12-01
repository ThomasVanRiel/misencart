import { describe, expect, it } from 'vitest';
import { classifySwipe, swipeTarget } from './gestures';

const W = 390;
const at = (x: number, y: number, ms = 0) => ({ x, y, at: ms });

describe('classifySwipe', () => {
	it('reads a quick horizontal swipe', () => {
		expect(classifySwipe(at(300, 400), at(180, 420, 200), W, false)).toBe('left');
		expect(classifySwipe(at(100, 400), at(220, 390, 200), W, false)).toBe('right');
	});

	it('ignores short, slow, diagonal and vertical moves', () => {
		expect(classifySwipe(at(200, 400), at(160, 400, 100), W, false)).toBeNull();
		expect(classifySwipe(at(300, 400), at(100, 400, 900), W, false)).toBeNull();
		expect(classifySwipe(at(300, 400), at(200, 330, 200), W, false)).toBeNull();
		expect(classifySwipe(at(200, 600), at(200, 300, 200), W, false)).toBeNull();
	});

	it('leaves the screen edges to the system back gesture', () => {
		expect(classifySwipe(at(10, 400), at(200, 400, 200), W, false)).toBeNull();
		expect(classifySwipe(at(380, 400), at(200, 400, 200), W, false)).toBeNull();
	});

	it('only counts swiping up when it starts on the tab bar', () => {
		expect(classifySwipe(at(200, 800), at(205, 700, 200), W, true)).toBe('up');
		expect(classifySwipe(at(200, 800), at(205, 700, 200), W, false)).toBeNull();
		// sideways on the tab bar still switches tabs
		expect(classifySwipe(at(300, 800), at(150, 805, 200), W, true)).toBe('left');
	});
});

describe('swipeTarget', () => {
	const tabs = ['week', 'list', 'recipes'] as const;
	it('goes to the neighbouring tab, not past the ends', () => {
		expect(swipeTarget(tabs, 'week', 'left')).toBe('list');
		expect(swipeTarget(tabs, 'list', 'left')).toBe('recipes');
		expect(swipeTarget(tabs, 'list', 'right')).toBe('week');
		expect(swipeTarget(tabs, 'week', 'right')).toBeNull();
		expect(swipeTarget(tabs, 'recipes', 'left')).toBeNull();
	});
});

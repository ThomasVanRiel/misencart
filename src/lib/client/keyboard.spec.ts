import { describe, expect, it } from 'vitest';
import { visibleArea } from './keyboard';

describe('visibleArea', () => {
	it('is nothing to adjust without a keyboard', () => {
		expect(visibleArea(844, { height: 844, offsetTop: 0, scale: 1 })).toBeNull();
	});

	it('lifts a sheet above the keyboard (Android: the page stays put)', () => {
		expect(visibleArea(844, { height: 500, offsetTop: 0, scale: 1 })).toEqual({
			height: 500,
			bottom: 344
		});
	});

	it('follows iOS scrolling the page to the focused field', () => {
		// keyboard 336 px; Safari scrolled the visible area 120 px down the page
		expect(visibleArea(844, { height: 508, offsetTop: 120, scale: 1 })).toEqual({
			height: 508,
			bottom: 216
		});
	});

	it('needs the layout height, not iOS innerHeight (which shrinks with the keyboard)', () => {
		// passing innerHeight (508 on iOS with the keyboard up) would see no keyboard at all
		expect(visibleArea(508, { height: 508, offsetTop: 120, scale: 1 })).toBeNull();
		expect(visibleArea(844, { height: 508, offsetTop: 120, scale: 1 })).not.toBeNull();
	});

	it('leaves sheets alone while zoomed in', () => {
		expect(visibleArea(844, { height: 422, offsetTop: 200, scale: 2 })).toBeNull();
	});
});

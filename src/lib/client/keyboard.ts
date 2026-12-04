/**
 * The part of the screen the on-screen keyboard leaves free, as CSS variables on <html> for
 * bottom sheets to fit in:
 * - `--vv-height`: height of the visible area
 * - `--vv-bottom`: how much of the page's bottom edge is hidden (by the keyboard)
 *
 * iOS Safari doesn't resize the page (or `dvh`) for the keyboard: it covers the page and scrolls
 * it to reveal the focused field, which pushes a bottom sheet half off screen. Android covers the
 * sheet's lower part. Both report the visible part as `window.visualViewport`.
 */

export interface VisibleArea {
	height: number;
	bottom: number;
}

/**
 * Visible area from the layout height and the visual viewport; null when there's nothing to
 * adjust, or while zoomed in (a pinch shrinks the visual viewport too, and sheets shouldn't).
 */
export function visibleArea(
	layoutHeight: number,
	vv: { height: number; offsetTop: number; scale: number }
): VisibleArea | null {
	if (Math.abs(vv.scale - 1) > 0.01) return null;
	const bottom = Math.max(0, Math.round(layoutHeight - vv.offsetTop - vv.height));
	const height = Math.round(vv.height);
	if (bottom < 1 && height >= layoutHeight - 1) return null;
	return { height, bottom };
}

/**
 * Whether the on-screen keyboard takes up part of the screen right now (the variables are set).
 * A focused field alone doesn't tell: sheets focus their field on open, and iOS doesn't show
 * the keyboard for a focus from code.
 */
export function keyboardOpen(): boolean {
	return document.documentElement.style.getPropertyValue('--vv-height') !== '';
}

/** Keep the variables up to date; returns a cleanup. */
export function trackKeyboard(): () => void {
	const vv = window.visualViewport;
	if (!vv) return () => {};
	const root = document.documentElement.style;
	let frame = 0;
	const update = () => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => {
			// Not innerHeight: iOS Safari shrinks it with the keyboard (it follows the visual
			// viewport), which hid the keyboard entirely. clientHeight is the layout viewport,
			// where position: fixed sheets live, on every browser.
			const area = visibleArea(document.documentElement.clientHeight, vv);
			if (area) {
				root.setProperty('--vv-height', `${area.height}px`);
				root.setProperty('--vv-bottom', `${area.bottom}px`);
			} else {
				root.removeProperty('--vv-height');
				root.removeProperty('--vv-bottom');
			}
		});
	};
	vv.addEventListener('resize', update);
	vv.addEventListener('scroll', update);
	update();
	return () => {
		cancelAnimationFrame(frame);
		vv.removeEventListener('resize', update);
		vv.removeEventListener('scroll', update);
	};
}

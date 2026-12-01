/**
 * Light or dark, per device: "auto" follows the system setting. The pick lives in localStorage
 * (a device preference, like who you are), and an inline script in app.html applies it before
 * the first paint; this module changes it from Instellingen.
 */
export type ThemePick = 'auto' | 'light' | 'dark';

const KEY = 'misencart:theme';
/** the bar above the page continues the gingham band (--c-gingham in app.css) */
const GINGHAM = { light: '#EEF5F0', dark: '#1F2A22' };

export function getTheme(): ThemePick {
	try {
		const pick = localStorage.getItem(KEY);
		return pick === 'light' || pick === 'dark' ? pick : 'auto';
	} catch {
		return 'auto';
	}
}

/** Same rule as the script in app.html. */
export function applyTheme(pick: ThemePick = getTheme()): void {
	const dark =
		pick === 'dark' || (pick !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
	document.documentElement.dataset.theme = dark ? 'dark' : 'light';
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute('content', dark ? GINGHAM.dark : GINGHAM.light);
}

export function setTheme(pick: ThemePick): void {
	try {
		if (pick === 'auto') localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, pick);
	} catch {
		// storage blocked: the pick holds until the page reloads
	}
	applyTheme(pick);
}

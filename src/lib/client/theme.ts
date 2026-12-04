/**
 * Light or dark, and the accent colour, per device. Light/dark: "auto" follows the system
 * setting. Accent: the device's pick, else the server's DEFAULT_ACCENT (rendered into
 * `data-accent-default` on <html>). Both picks live in localStorage (a device preference, like who
 * you are), and an inline script in app.html applies them before the first paint; this module
 * changes them from Instellingen.
 */
import { GINGHAM, isAccent, type Accent } from '#lib/accents.ts';

export type ThemePick = 'auto' | 'light' | 'dark';

const KEY = 'misencart:theme';
const ACCENT_KEY = 'misencart:accent';

export function getTheme(): ThemePick {
	try {
		const pick = localStorage.getItem(KEY);
		return pick === 'light' || pick === 'dark' ? pick : 'auto';
	} catch {
		return 'auto';
	}
}

/** The server's default accent, as rendered into the page. */
export function defaultAccent(): Accent {
	const value = document.documentElement.dataset.accentDefault;
	return isAccent(value) ? value : 'green';
}

/** This device's accent: its own pick, else the server's default. */
export function getAccent(): Accent {
	try {
		const pick = localStorage.getItem(ACCENT_KEY);
		if (isAccent(pick)) return pick;
	} catch {
		// storage blocked
	}
	return defaultAccent();
}

/** Same rule as the script in app.html. */
export function applyTheme(pick: ThemePick = getTheme(), accent: Accent = getAccent()): void {
	const dark =
		pick === 'dark' || (pick !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
	const root = document.documentElement;
	root.dataset.theme = dark ? 'dark' : 'light';
	root.dataset.accent = accent;
	// the bar above the page continues the gingham band (--c-gingham in app.css)
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute('content', GINGHAM[accent][dark ? 'dark' : 'light']);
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

/** Picking the server's default stores nothing, so the device follows the server again. */
export function setAccent(accent: Accent): void {
	try {
		if (accent === defaultAccent()) localStorage.removeItem(ACCENT_KEY);
		else localStorage.setItem(ACCENT_KEY, accent);
	} catch {
		// storage blocked: the pick holds until the page reloads
	}
	applyTheme(getTheme(), accent);
}

/**
 * Accent colours: green and a few presets, picked per device in Instellingen (Kleur), with the
 * server's DEFAULT_ACCENT for devices that haven't picked one. The colour tokens live in
 * src/app.css (`:root[data-accent=…]`); this file has what scripts need: the names, the swatch
 * and the phone-bar colour (`theme-color`, the gingham band's colour). Imported by app.html's
 * inline script through the hook, by theme.ts and by Instellingen.
 */
export const ACCENTS = ['green', 'teal', 'blue', 'plum', 'berry'] as const;
export type Accent = (typeof ACCENTS)[number];
export const DEFAULT_ACCENT: Accent = 'green';

export const isAccent = (value: unknown): value is Accent =>
	(ACCENTS as readonly unknown[]).includes(value);

/** --c-primary-fill: the same in light and dark, so the swatch needs no theme */
export const SWATCH: Record<Accent, string> = {
	green: '#2f7d4f',
	teal: '#017b80',
	blue: '#3f6da7',
	plum: '#865691',
	berry: '#9d4f63'
};

/** --c-gingham per theme: the colour of the bar above the page */
export const GINGHAM: Record<Accent, { light: string; dark: string }> = {
	green: { light: '#EEF5F0', dark: '#1F2A22' },
	teal: { light: '#ECF5F5', dark: '#1A2A2B' },
	blue: { light: '#EFF3FA', dark: '#202731' },
	plum: { light: '#F6F1F7', dark: '#2C242D' },
	berry: { light: '#F9F0F2', dark: '#302325' }
};

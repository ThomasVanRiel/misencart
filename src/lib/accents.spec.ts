import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCENTS, GINGHAM, SWATCH } from './accents';

const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');

/** The custom properties of the first rule with exactly this selector. */
function block(selector: string): Record<string, string> {
	const start = css.indexOf(`${selector} {`);
	if (start < 0) return {};
	const body = css.slice(start + selector.length + 2, css.indexOf('}', start));
	return Object.fromEntries(
		[...body.matchAll(/(--c-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])
	);
}

const LIGHT = ':root';
const DARK = ":root[data-theme='dark']";
const tokens = (accent: string, dark: boolean) =>
	accent === 'green'
		? block(dark ? DARK : LIGHT)
		: block(dark ? `${DARK}[data-accent='${accent}']` : `:root[data-accent='${accent}']`);

/** every token an accent has to set: green's own accent tokens */
const ACCENT_TOKENS = [
	'--c-primary',
	'--c-primary-dark',
	'--c-primary-tint',
	'--c-primary-tint-strong',
	'--c-primary-border',
	'--c-primary-fill',
	'--c-primary-fill-hover',
	'--c-on-inverse-accent',
	'--c-gingham',
	'--c-gingham-check'
];

function luminance(hex: string) {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
	const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (hi + 0.05) / (lo + 0.05);
}

describe('accent colours', () => {
	it.each(ACCENTS)('%s sets every accent token in light and dark', (accent) => {
		for (const dark of [false, true]) {
			const set = tokens(accent, dark);
			for (const token of ACCENT_TOKENS)
				expect(set, `${token} (dark: ${dark})`).toHaveProperty(token);
		}
	});

	it.each(ACCENTS)('%s: accents.ts matches app.css', (accent) => {
		const light = tokens(accent, false);
		const dark = tokens(accent, true);
		expect(light['--c-primary-fill'].toLowerCase()).toBe(SWATCH[accent].toLowerCase());
		expect(dark['--c-primary-fill'].toLowerCase()).toBe(SWATCH[accent].toLowerCase());
		expect(light['--c-gingham'].toLowerCase()).toBe(GINGHAM[accent].light.toLowerCase());
		expect(dark['--c-gingham'].toLowerCase()).toBe(GINGHAM[accent].dark.toLowerCase());
	});

	it.each(ACCENTS)('%s keeps text and buttons readable (WCAG AA)', (accent) => {
		const light = tokens(accent, false);
		const dark = tokens(accent, true);
		const ground = block(LIGHT)['--c-ground'];
		const darkSurface = block(DARK)['--c-surface'];
		expect(contrast(light['--c-primary'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
		expect(contrast(light['--c-primary'], ground)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(light['--c-primary'], light['--c-primary-tint'])).toBeGreaterThanOrEqual(4.5);
		expect(contrast(light['--c-primary-fill'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
		expect(contrast(dark['--c-primary'], darkSurface)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(dark['--c-primary'], dark['--c-primary-tint'])).toBeGreaterThanOrEqual(4.5);
		expect(contrast(dark['--c-primary-fill'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
	});

	it('DEFAULT_ACCENT accepts exactly these names', () => {
		const env = readFileSync(new URL('../env.ts', import.meta.url), 'utf8');
		const list = /DEFAULT_ACCENT[\s\S]*?\[([^\]]+)\]\.includes/.exec(env)?.[1];
		expect(list?.match(/'(\w+)'/g)?.map((s) => s.slice(1, -1))).toEqual([...ACCENTS]);
	});
});

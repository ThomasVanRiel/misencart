import { afterEach, describe, expect, it } from 'vitest';
import { currentLocale, messages, pickLocale, setLocaleSource, t, type Locale } from './index.ts';

describe('pickLocale', () => {
	it('uses the server default over the browser, but not over the device pick', () => {
		expect(pickLocale(undefined, 'en-US,en;q=0.9', 'nl')).toBe('nl');
		expect(pickLocale(undefined, null, 'fr')).toBe('fr');
		expect(pickLocale('en', 'fr', 'nl')).toBe('en');
		expect(pickLocale(undefined, 'en-US', 'auto')).toBe('en');
	});

	it('prefers the cookie', () => {
		expect(pickLocale('fr', 'en-US,en;q=0.9')).toBe('fr');
	});

	it('ignores an unknown cookie', () => {
		expect(pickLocale('de', 'en-GB')).toBe('en');
	});

	it('takes the first supported browser language by weight', () => {
		expect(pickLocale(undefined, 'de-DE,de;q=0.9,fr-BE;q=0.8,en;q=0.7')).toBe('fr');
		expect(pickLocale(undefined, 'en;q=0.5, nl-BE')).toBe('nl');
		expect(pickLocale(undefined, 'fr;q=0, en')).toBe('en');
	});

	it('falls back to Dutch', () => {
		expect(pickLocale(undefined, null)).toBe('nl');
		expect(pickLocale(undefined, 'de, es;q=0.8')).toBe('nl');
		expect(pickLocale(undefined, '*')).toBe('nl');
	});
});

describe('t', () => {
	let locale: Locale | undefined;
	setLocaleSource(() => locale);
	afterEach(() => (locale = undefined));

	it('is Dutch without a locale', () => {
		expect(currentLocale()).toBe('nl');
		expect(t.nav.list).toBe('Lijst');
	});

	it('follows the current locale', () => {
		locale = 'en';
		expect(t.nav.list).toBe('List');
		locale = 'fr';
		expect(t.list.pendingItems(2)).toBe('encore 2 ingrédients à vérifier');
	});

	it('has a full week of days and a full year of months in every language', () => {
		for (const m of Object.values(messages)) {
			expect(m.dates.dayShort).toHaveLength(7);
			expect(m.dates.dayLong).toHaveLength(7);
			expect(m.dates.months).toHaveLength(12);
		}
	});
});

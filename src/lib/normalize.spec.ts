import { describe, expect, it } from 'vitest';
import { displayName, normalizeName } from './normalize';

describe('normalizeName', () => {
	it('lowercases and trims', () => {
		expect(normalizeName('  Uien ')).toBe('uien');
	});

	it('strips accents', () => {
		expect(normalizeName('Crème fraîche')).toBe('creme fraiche');
		expect(normalizeName('Ingrediënten')).toBe('ingredienten');
	});

	it('collapses inner whitespace', () => {
		expect(normalizeName('rode \t  uien')).toBe('rode uien');
	});

	it('keeps hyphens and digits', () => {
		expect(normalizeName('Wc-papier 12')).toBe('wc-papier 12');
	});
});

describe('displayName', () => {
	it('capitalises the first letter and tidies whitespace', () => {
		expect(displayName('  tomaaten ')).toBe('Tomaaten');
		expect(displayName('rode  uien')).toBe('Rode uien');
		expect(displayName('ijsblokjes')).toBe('Ijsblokjes');
	});
});

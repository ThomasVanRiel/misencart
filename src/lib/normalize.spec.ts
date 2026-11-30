import { describe, expect, it } from 'vitest';
import { normalizeName } from './normalize';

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

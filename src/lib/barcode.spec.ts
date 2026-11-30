import { describe, expect, it } from 'vitest';
import { code128, code128Values, ean13, eanCheckDigit, normalizeEan13 } from './barcode';

const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);

describe('Code 128', () => {
	it('uses code set C for digit pairs, with the right checksum', () => {
		// start C (105), 12, 34, 56, checksum (105 + 12*1 + 34*2 + 56*3) % 103 = 353 % 103 = 44, stop
		expect(code128Values('123456')).toEqual([105, 12, 34, 56, 44, 106]);
	});

	it('uses code set B for text', () => {
		// start B (104), "A" = 33, checksum (104 + 33) % 103 = 34
		expect(code128Values('A')).toEqual([104, 33, 34, 106]);
	});

	it('produces 11 modules per symbol and 13 for the stop, starting with a bar', () => {
		const runs = code128('2200123456789');
		const symbols = code128Values('2200123456789').length;
		expect(sum(runs)).toBe((symbols - 1) * 11 + 13);
		expect(runs.length % 2).toBe(1); // bar, space, …, bar
	});

	it('rejects characters it cannot encode', () => {
		expect(() => code128('é')).toThrow();
	});
});

describe('EAN-13', () => {
	it('computes and checks the check digit', () => {
		expect(eanCheckDigit('400638133393')).toBe(1);
		expect(normalizeEan13('4006381333931')).toBe('4006381333931');
		expect(normalizeEan13('400638133393')).toBe('4006381333931');
		expect(normalizeEan13('4006381333932')).toBeNull();
		expect(normalizeEan13('abc')).toBeNull();
	});

	it('is 95 modules wide', () => {
		expect(sum(ean13('4006381333931'))).toBe(95);
	});
});

describe('Code 128 table', () => {
	it('has 106 distinct 11-module symbols plus a 13-module stop', async () => {
		const { CODE128 } = await import('./barcode');
		expect(CODE128).toHaveLength(107);
		const widths = (p: string) => [...p].reduce((s, d) => s + Number(d), 0);
		expect(CODE128.slice(0, 106).every((p) => p.length === 6 && widths(p) === 11)).toBe(true);
		expect(widths(CODE128[106])).toBe(13);
		expect(new Set(CODE128).size).toBe(107);
	});
});

import { describe, expect, it } from 'vitest';
import { messages, setLocaleSource, type Locale } from '../index.ts';
import { makeLineParser, parseQtyText } from '../../parse.ts';
import { formatQty, UNITS, type Qty } from '../../quantity.ts';
import { qtyToText } from '../../format.ts';
import { ALL_WORDS, LANGUAGES, type Words } from './index.ts';

/** what each word means in one language: a unit, a piece, a number, a measure */
function meanings(w: Words): Map<string, string> {
	const out = new Map<string, string>();
	const add = (word: string, meaning: string) => {
		const key = word.toLowerCase();
		const had = out.get(key);
		if (had && had !== meaning) throw new Error(`"${word}" means ${had} and ${meaning}`);
		out.set(key, meaning);
	};
	for (const [unit, list] of Object.entries(w.units)) for (const x of list) add(x, `unit ${unit}`);
	for (const x of w.pieces) add(x, 'piece');
	for (const c of w.conversions) for (const x of c.words) add(x, `${c.factor} ${c.unit}`);
	for (const x of w.cups) add(x, 'cup');
	for (const [x, n] of Object.entries(w.numbers)) add(x, `number ${n}`);
	for (const x of w.durations.seconds) add(x, 'seconds');
	for (const x of w.durations.minutes) add(x, 'minutes');
	for (const x of w.durations.hours) add(x, 'hours');
	return out;
}

describe('words', () => {
	it('means one thing within each language', () => {
		for (const w of Object.values(LANGUAGES)) expect(() => meanings(w)).not.toThrow();
	});

	it('means the same in every language that has it', () => {
		const seen = new Map<string, [string, string]>();
		for (const [lang, w] of Object.entries(LANGUAGES)) {
			for (const [word, meaning] of meanings(w)) {
				const had = seen.get(word);
				if (had) expect(meaning, `"${word}" in ${had[0]} and ${lang}`).toBe(had[1]);
				else seen.set(word, [lang, meaning]);
			}
		}
	});

	it('has words for every unit in every language', () => {
		for (const w of Object.values(LANGUAGES)) {
			for (const unit of UNITS) expect(w.units[unit].length).toBeGreaterThan(0);
		}
	});
});

describe('units on screen', () => {
	let locale: Locale | undefined;
	setLocaleSource(() => locale);

	it.each(Object.keys(messages) as Locale[])('%s: every label reads back as its unit', (lang) => {
		locale = lang;
		for (const unit of UNITS) {
			for (const value of [1, 2, 1.5]) {
				const qty: Qty = [{ value, unit }];
				expect(parseQtyText(qtyToText(qty)), `${lang} ${qtyToText(qty)}`).toEqual(qty);
			}
		}
		locale = undefined;
	});

	it('shows units and decimals in the device language', () => {
		const qty: Qty = [
			{ value: 1.5, unit: 'kg' },
			{ value: 2, unit: 'blik' }
		];
		locale = 'nl';
		expect(formatQty(qty)).toBe('1,5 kg + 2 blik');
		locale = 'en';
		expect(formatQty(qty)).toBe('1.5 kg + 2 cans');
		locale = 'fr';
		expect(formatQty(qty)).toBe('1,5 kg + 2 boîtes');
		expect(formatQty([{ value: 1, unit: 'el' }])).toBe('1 c. à s.');
		locale = undefined;
	});

	it('has no thousands separator, so amounts read back', () => {
		for (const lang of ['nl', 'en', 'fr'] as const) {
			locale = lang;
			expect(qtyToText([{ value: 1500, unit: 'g' }])).toBe('1500 g');
		}
		locale = undefined;
	});
});

describe('a parser with one language', () => {
	it('only reads that language', () => {
		const french = makeLineParser(LANGUAGES.fr);
		expect(french.parseLine('2 boîtes de tomates')?.qty).toEqual([{ value: 2, unit: 'blik' }]);
		expect(french.parseLine('2 blikjes tomaten')).toEqual({
			name: 'blikjes tomaten',
			qty: [{ value: 2, unit: null }]
		});
	});

	it('the default reads them all', () => {
		expect(Object.keys(ALL_WORDS.numbers)).toEqual(expect.arrayContaining(['een', 'a', 'une']));
	});
});

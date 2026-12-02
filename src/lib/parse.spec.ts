import { describe, expect, it } from 'vitest';
import { parseInput, parseLine, parseQtyText, splitInput } from './parse';

describe('parseLine', () => {
	it.each([
		['tomaten', 'tomaten', []],
		['2 tomaten', 'tomaten', [{ value: 2, unit: null }]],
		['tomaten 2', 'tomaten', [{ value: 2, unit: null }]],
		['tomaten x2', 'tomaten', [{ value: 2, unit: null }]],
		['tomaten ×2', 'tomaten', [{ value: 2, unit: null }]],
		['2x tomaten', 'tomaten', [{ value: 2, unit: null }]],
		['2 x tomaten', 'tomaten', [{ value: 2, unit: null }]],
		['600 g kippendijen', 'kippendijen', [{ value: 600, unit: 'g' }]],
		['600g kip', 'kip', [{ value: 600, unit: 'g' }]],
		['kip 600 g', 'kip', [{ value: 600, unit: 'g' }]],
		['kip 600g', 'kip', [{ value: 600, unit: 'g' }]],
		['1,5 kg aardappelen', 'aardappelen', [{ value: 1.5, unit: 'kg' }]],
		['1.5 l melk', 'melk', [{ value: 1.5, unit: 'l' }]],
		['½ bosje koriander', 'koriander', [{ value: 0.5, unit: 'bosje' }]],
		['2 handvol olijven', 'olijven', [{ value: 2, unit: 'handvol' }]],
		['1 bakje olijven', 'olijven', [{ value: 1, unit: 'bakje' }]],
		['2 punnets strawberries', 'strawberries', [{ value: 2, unit: 'bakje' }]],
		['1 barquette de fraises', 'fraises', [{ value: 1, unit: 'bakje' }]],
		['1/2 pak boter', 'boter', [{ value: 0.5, unit: 'pak' }]],
		['2 pakken melk', 'melk', [{ value: 2, unit: 'pak' }]],
		['3 blikjes tomatenblokjes', 'tomatenblokjes', [{ value: 3, unit: 'blik' }]],
		['2 el olijfolie', 'olijfolie', [{ value: 2, unit: 'el' }]],
		['4 stuks paprika', 'paprika', [{ value: 4, unit: null }]],
		['Wc-papier 12', 'Wc-papier', [{ value: 12, unit: null }]]
	])('%s', (input, name, qty) => {
		expect(parseLine(input)).toEqual({ name, qty });
	});

	it.each([
		['2 cans of chickpeas', 'chickpeas', [{ value: 2, unit: 'blik' }]],
		['1 tbsp honey', 'honey', [{ value: 1, unit: 'el' }]],
		['3 bags crisps', 'crisps', [{ value: 3, unit: 'zak' }]],
		['2 boîtes de tomates', 'tomates', [{ value: 2, unit: 'blik' }]],
		["1 boîte d'ananas", 'ananas', [{ value: 1, unit: 'blik' }]],
		['1 boîte d’ananas', 'ananas', [{ value: 1, unit: 'blik' }]],
		['2 c. à s. sucre', 'sucre', [{ value: 2, unit: 'el' }]],
		['1 paquet de beurre', 'beurre', [{ value: 1, unit: 'pak' }]],
		['lait 2 l', 'lait', [{ value: 2, unit: 'l' }]],
		['4 pièces poivron', 'poivron', [{ value: 4, unit: null }]]
	])('English and French: %s', (input, name, qty) => {
		expect(parseLine(input)).toEqual({ name, qty });
	});

	it('keeps "de" in a name without a unit', () => {
		expect(parseLine('2 de tomaten')?.name).toBe('de tomaten');
	});

	it('does not read a unit out of a word ("2 gehakt" is 2 × gehakt)', () => {
		expect(parseLine('2 gehakt')).toEqual({ name: 'gehakt', qty: [{ value: 2, unit: null }] });
	});

	it('keeps names that only look like amounts', () => {
		expect(parseLine('7up')).toEqual({ name: '7up', qty: [] });
		expect(parseLine('pakken')).toEqual({ name: 'pakken', qty: [] });
		expect(parseLine('2 pakken')).toEqual({ name: 'pakken', qty: [{ value: 2, unit: null }] });
		expect(parseLine('Pizza 4 kazen')).toEqual({ name: 'Pizza 4 kazen', qty: [] });
	});

	it('keeps casing and trims whitespace', () => {
		expect(parseLine('  Rode   uien  ')).toEqual({ name: 'Rode uien', qty: [] });
	});

	it('strips list markers from pasted lists', () => {
		expect(parseLine('- melk')?.name).toBe('melk');
		expect(parseLine('• 2 tomaten')).toEqual({ name: 'tomaten', qty: [{ value: 2, unit: null }] });
		expect(parseLine('[ ] brood')?.name).toBe('brood');
		expect(parseLine('[x] brood')?.name).toBe('brood');
		expect(parseLine('☐ eieren')?.name).toBe('eieren');
		expect(parseLine('1. kaas')).toEqual({ name: 'kaas', qty: [] });
		expect(parseLine('2) kaas')).toEqual({ name: 'kaas', qty: [] });
	});

	it('returns null for blank lines', () => {
		expect(parseLine('   ')).toBeNull();
		expect(parseLine('- ')).toBeNull();
	});
});

describe('splitInput', () => {
	it('splits on commas, semicolons and newlines', () => {
		expect(splitInput('melk, brood,eieren')).toEqual(['melk', 'brood', 'eieren']);
		expect(splitInput('melk; brood')).toEqual(['melk', 'brood']);
		expect(splitInput('melk\nbrood\r\n\neieren')).toEqual(['melk', 'brood', 'eieren']);
	});

	it('keeps decimal commas', () => {
		expect(splitInput('1,5 kg kip, melk')).toEqual(['1,5 kg kip', 'melk']);
	});

	it('still splits a comma followed by a space and a number', () => {
		expect(splitInput('tomaten 2, 3 uien')).toEqual(['tomaten 2', '3 uien']);
	});
});

describe('parseInput', () => {
	it('parses a pasted list', () => {
		const pasted = `Boodschappen
- 2 tomaten
- melk

- 600 g kip`;
		expect(parseInput(pasted)).toEqual([
			{ name: 'Boodschappen', qty: [] },
			{ name: 'tomaten', qty: [{ value: 2, unit: null }] },
			{ name: 'melk', qty: [] },
			{ name: 'kip', qty: [{ value: 600, unit: 'g' }] }
		]);
	});
});

describe('parseQtyText', () => {
	it('reads amounts on their own', () => {
		expect(parseQtyText('2')).toEqual([{ value: 2, unit: null }]);
		expect(parseQtyText('x2')).toEqual([{ value: 2, unit: null }]);
		expect(parseQtyText('600 g')).toEqual([{ value: 600, unit: 'g' }]);
		expect(parseQtyText('1,5kg')).toEqual([{ value: 1.5, unit: 'kg' }]);
		expect(parseQtyText('600 g + 1 pak')).toEqual([
			{ value: 600, unit: 'g' },
			{ value: 1, unit: 'pak' }
		]);
	});

	it('treats empty input as no amount', () => {
		expect(parseQtyText('  ')).toEqual([]);
	});

	it('rejects text it cannot read', () => {
		expect(parseQtyText('veel')).toBeNull();
		expect(parseQtyText('2 kopjes')).toBeNull();
		expect(parseQtyText('0')).toBeNull();
	});
});

describe('pasting a Google Doc list', () => {
	it('handles bullets, checklist boxes, tabs and stray headings', () => {
		const doc = 'Boodschappen\n●\tMelk x2\n○\t600 g gehakt\n■ Wc-papier\n☐ brood\n\n☑ eieren\n';
		expect(parseInput(doc)).toEqual([
			{ name: 'Boodschappen', qty: [] },
			{ name: 'Melk', qty: [{ value: 2, unit: null }] },
			{ name: 'gehakt', qty: [{ value: 600, unit: 'g' }] },
			{ name: 'Wc-papier', qty: [] },
			{ name: 'brood', qty: [] },
			{ name: 'eieren', qty: [] }
		]);
	});
});

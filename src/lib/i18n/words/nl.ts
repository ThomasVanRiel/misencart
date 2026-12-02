/** Dutch (Flemish) words for the parsers; see index.ts. */
import type { Words } from './index.ts';

export const nl: Words = {
	units: {
		g: ['g', 'gr', 'gram'],
		kg: ['kg', 'kilo', 'kilogram'],
		ml: ['ml', 'milliliter'],
		l: ['l', 'liter'],
		el: ['el', 'eetlepel', 'eetlepels'],
		tl: ['tl', 'koffielepel', 'koffielepels', 'theelepel', 'theelepels'],
		bosje: ['bosje', 'bosjes'],
		handvol: ['handvol', 'handvollen', 'handje', 'handjes'],
		blik: ['blik', 'blikje', 'blikken', 'blikjes'],
		pot: ['pot', 'potje', 'potten', 'potjes'],
		pak: ['pak', 'pakje', 'pakken', 'pakjes'],
		zak: ['zak', 'zakje', 'zakken', 'zakjes'],
		bakje: ['bakje', 'bakjes']
	},
	pieces: ['st', 'stuk', 'stuks', 'teen', 'teentje', 'teentjes', 'tenen', 'snede', 'sneden'],
	sizes: ['klein', 'kleine', 'groot', 'grote', 'middelgroot', 'middelgrote'],
	numbers: { een: 1, één: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, half: 0.5, halve: 0.5 },
	conversions: [{ words: ['cl', 'centiliter'], unit: 'ml', factor: 10 }],
	cups: ['kop', 'kopje', 'kopjes'],
	pinches: ['snuifje', 'snufje', 'mespuntje', 'scheutje', 'scheut'],
	bunches: ['bosje', 'handvol', 'handje'],
	of: ['van'],
	articles: ['de', 'het'],
	rangeWords: ['tot', 'of'],
	and: ['en'],
	optional: ['optioneel', 'naar keuze'],
	prep: [
		'fijngesneden',
		'gesneden',
		'fijngehakt',
		'geraspt',
		'geperst',
		'geschild',
		'in blokjes',
		'in reepjes',
		'in schijfjes',
		'vers',
		'verse',
		'gesmolten',
		'zacht',
		'naar smaak',
		'om te serveren'
	],
	headers: {
		ingredients: ['ingrediënten', 'ingredienten', 'benodigdheden', 'nodig'],
		method: ['bereiding', 'werkwijze', 'stappen', 'instructies']
	},
	durations: {
		seconds: ['sec', 'seconde', 'seconden', 'secondje', 'secondjes'],
		minutes: ['min', 'minuut', 'minuten', 'minuutje', 'minuutjes'],
		hours: ['u', 'uur', 'uren', 'uurtje', 'uurtjes'],
		phrases: [
			['anderhalf uur', 90 * 60],
			['een half uur', 30 * 60],
			['een halfuur', 30 * 60],
			['half uur', 30 * 60],
			['halfuur', 30 * 60],
			['een kwartier', 15 * 60],
			['kwartier', 15 * 60],
			['een uur', 60 * 60],
			['één uur', 60 * 60]
		]
	}
};

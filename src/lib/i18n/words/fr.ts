/** French words for the parsers; see index.ts. */
import type { Words } from './index.ts';

export const fr: Words = {
	units: {
		g: ['g', 'gr', 'gramme', 'grammes'],
		kg: ['kg', 'kilo', 'kilos', 'kilogramme', 'kilogrammes'],
		ml: ['ml', 'millilitre', 'millilitres'],
		l: ['l', 'litre', 'litres'],
		el: [
			'c. à s.',
			'c.à.s.',
			'càs',
			'cs',
			'cuillère à soupe',
			'cuillères à soupe',
			'cuil. à soupe'
		],
		tl: ['c. à c.', 'c.à.c.', 'càc', 'cc', 'cuillère à café', 'cuillères à café', 'cuil. à café'],
		bosje: ['botte', 'bottes', 'bouquet', 'bouquets'],
		handvol: ['poignée', 'poignées'],
		blik: ['boîte', 'boîtes', 'boite', 'boites', 'conserve', 'conserves'],
		pot: ['pot', 'pots', 'bocal', 'bocaux'],
		pak: ['paquet', 'paquets'],
		zak: ['sachet', 'sachets', 'sac', 'sacs'],
		bakje: ['barquette', 'barquettes']
	},
	pieces: [
		'pièce',
		'pièces',
		'gousse',
		'gousses',
		'tranche',
		'tranches',
		'branche',
		'branches',
		'filet',
		'filets'
	],
	sizes: ['petit', 'petite', 'petits', 'petites', 'grand', 'grande', 'grands', 'grandes', 'gros'],
	numbers: { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, demi: 0.5 },
	conversions: [{ words: ['cl', 'centilitre', 'centilitres'], unit: 'ml', factor: 10 }],
	cups: ['tasse', 'tasses'],
	pinches: ['pincée', 'trait', 'soupçon'],
	bunches: ['botte', 'bouquet', 'poignée'],
	of: ['de', "d'"],
	articles: ['le', 'la', 'les', "l'"],
	rangeWords: ['à', 'ou'],
	and: ['et'],
	optional: ['facultatif', 'facultative', 'optionnel', 'optionnelle'],
	prep: [
		'haché',
		'hachée',
		'hachés',
		'hachées',
		'émincé',
		'émincée',
		'émincés',
		'émincées',
		'râpé',
		'râpée',
		'coupé en dés',
		'coupée en dés',
		'en dés',
		'en rondelles',
		'pelé',
		'pelée',
		'écrasé',
		'écrasée',
		'fondu',
		'fondue',
		'frais',
		'fraîche',
		'finement',
		'grossièrement',
		'selon le goût',
		'pour servir'
	],
	headers: {
		ingredients: ['ingrédients', 'ingrédient', 'il vous faut'],
		method: ['préparation', 'étapes', 'instructions', 'recette']
	},
	durations: {
		seconds: ['s', 'sec', 'seconde', 'secondes'],
		minutes: ['min', 'minute', 'minutes'],
		hours: ['h', 'heure', 'heures'],
		phrases: [
			['une heure et demie', 90 * 60],
			['une demi-heure', 30 * 60],
			['demi-heure', 30 * 60],
			["un quart d'heure", 15 * 60],
			['une heure', 60 * 60]
		]
	}
};

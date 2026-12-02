/** English words for the parsers; see index.ts. */
import type { Words } from './index.ts';

export const en: Words = {
	units: {
		g: ['g', 'gr', 'gram', 'grams', 'gramme', 'grammes'],
		kg: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms'],
		ml: ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'],
		l: ['l', 'liter', 'liters', 'litre', 'litres'],
		el: ['tbsp', 'tbsps', 'tbs', 'tablespoon', 'tablespoons'],
		tl: ['tsp', 'tsps', 'teaspoon', 'teaspoons'],
		bosje: ['bunch', 'bunches'],
		handvol: ['handful', 'handfuls'],
		blik: ['can', 'cans', 'tin', 'tins'],
		pot: ['jar', 'jars'],
		pak: ['pack', 'packs', 'packet', 'packets', 'package', 'packages'],
		zak: ['bag', 'bags'],
		bakje: ['tub', 'tubs', 'punnet', 'punnets']
	},
	pieces: [
		'piece',
		'pieces',
		'pc',
		'pcs',
		'clove',
		'cloves',
		'stalk',
		'stalks',
		'sprig',
		'sprigs',
		'slice',
		'slices',
		'fillet',
		'fillets'
	],
	sizes: ['large', 'medium', 'small'],
	numbers: { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5 },
	conversions: [
		{ words: ['cl'], unit: 'ml', factor: 10 },
		{ words: ['oz', 'ounce', 'ounces'], unit: 'g', factor: 28, approximate: true },
		{ words: ['lb', 'lbs', 'pound', 'pounds'], unit: 'g', factor: 454, approximate: true }
	],
	cups: ['cup', 'cups'],
	pinches: ['pinch', 'dash', 'splash', 'drizzle'],
	bunches: ['bunch', 'handful'],
	of: ['of'],
	articles: ['the'],
	rangeWords: ['to', 'or'],
	and: ['and'],
	optional: ['optional'],
	prep: [
		'finely',
		'roughly',
		'thinly',
		'freshly',
		'chopped',
		'diced',
		'sliced',
		'minced',
		'grated',
		'crushed',
		'peeled',
		'deseeded',
		'halved',
		'quartered',
		'cubed',
		'torn',
		'melted',
		'softened',
		'beaten',
		'drained',
		'rinsed',
		'trimmed',
		'boneless',
		'skinless',
		'fresh',
		'ripe',
		'to serve',
		'to taste',
		'for serving',
		'for garnish',
		'plus extra',
		'or more'
	],
	headers: {
		ingredients: ['ingredient', 'ingredients', 'you will need', 'what you need'],
		method: [
			'method',
			'instruction',
			'instructions',
			'direction',
			'directions',
			'step',
			'steps',
			'preparation',
			'how to make',
			'how to make it'
		]
	},
	durations: {
		seconds: ['sec', 'secs', 'second', 'seconds'],
		minutes: ['min', 'mins', 'minute', 'minutes'],
		hours: ['h', 'hr', 'hrs', 'hour', 'hours'],
		phrases: [
			['an hour and a half', 90 * 60],
			['half an hour', 30 * 60],
			['a quarter of an hour', 15 * 60],
			['quarter of an hour', 15 * 60],
			['an hour', 60 * 60],
			['one hour', 60 * 60]
		]
	}
};

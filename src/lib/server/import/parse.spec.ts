import { describe, expect, it } from 'vitest';
import { singular, translate } from './dictionary';
import { fromJsonLd, parseIngredient, splitRecipe } from './parse';

describe('parseIngredient', () => {
	const p = (line: string) => {
		const r = parseIngredient(line);
		return { name: r.name, qty: r.qty, approximate: r.approximate, optional: r.optional };
	};

	it.each([
		['2 onions, finely chopped', 'onions', [{ value: 2, unit: null }], false],
		['500g boneless chicken thighs', 'chicken thighs', [{ value: 500, unit: 'g' }], false],
		['2 tbsp garam masala', 'garam masala', [{ value: 2, unit: 'el' }], false],
		['1 tsp ground cumin', 'ground cumin', [{ value: 1, unit: 'tl' }], false],
		['400ml can coconut milk', 'coconut milk', [{ value: 1, unit: 'blik' }], false],
		['2 x 400g tins chopped tomatoes', 'tomatoes', [{ value: 2, unit: 'blik' }], false],
		['1 1/2 kg potatoes', 'potatoes', [{ value: 1.5, unit: 'kg' }], false],
		['½ lemon, juiced', 'lemon', [{ value: 0.5, unit: null }], false],
		['3 garlic cloves, crushed', 'garlic cloves', [{ value: 3, unit: null }], false],
		['2-3 carrots', 'carrots', [{ value: 3, unit: null }], false],
		['8 oz mushrooms', 'mushrooms', [{ value: 225, unit: 'g' }], true],
		['1 lb ground beef', 'ground beef', [{ value: 455, unit: 'g' }], true],
		['1 cup basmati rice', 'basmati rice', [{ value: 200, unit: 'g' }], true],
		['2 cups milk', 'milk', [{ value: 480, unit: 'ml' }], true],
		['a small bunch of coriander', 'coriander', [{ value: 1, unit: 'bosje' }], false],
		['a handful of olives', 'olives', [{ value: 1, unit: 'handvol' }], false],
		['een handje noten', 'noten', [{ value: 1, unit: 'handvol' }], false],
		['une poignée de roquette', 'roquette', [{ value: 1, unit: 'handvol' }], false],
		['salt and pepper', 'salt and pepper', [], false],
		['a pinch of salt', 'salt', [], false],
		['1 large egg', 'egg', [{ value: 1, unit: null }], false],
		['200 g feta (crumbled)', 'feta', [{ value: 200, unit: 'g' }], false]
	])('%s', (line, name, qty, approximate) => {
		expect(p(line)).toMatchObject({ name, qty, approximate });
	});

	it.each([
		['2 oignons, émincés', 'oignons', [{ value: 2, unit: null }], false],
		['400 g de farine', 'farine', [{ value: 400, unit: 'g' }], false],
		['2 c. à s. de sucre', 'sucre', [{ value: 2, unit: 'el' }], false],
		['1 boîte de tomates concassées', 'tomates concassées', [{ value: 1, unit: 'blik' }], false],
		['20 cl de crème', 'crème', [{ value: 200, unit: 'ml' }], false],
		['une pincée de sel', 'sel', [], false],
		['une botte de persil', 'persil', [{ value: 1, unit: 'bosje' }], false],
		['3 gousses d’ail', 'ail', [{ value: 3, unit: null }], false],
		['deux œufs', 'œufs', [{ value: 2, unit: null }], false],
		['2 à 3 carottes', 'carottes', [{ value: 3, unit: null }], false],
		['500 g gehakt', 'gehakt', [{ value: 500, unit: 'g' }], false],
		['2 eetlepels olijfolie', 'olijfolie', [{ value: 2, unit: 'el' }], false],
		['een snuifje zout', 'zout', [], false],
		['2 teentjes look, geperst', 'look', [{ value: 2, unit: null }], false]
	])('French and Dutch: %s', (line, name, qty, approximate) => {
		expect(p(line)).toMatchObject({ name, qty, approximate });
	});

	it('flags optional ingredients', () => {
		expect(p('fresh chilli, to serve (optional)')).toMatchObject({
			name: 'chilli',
			optional: true
		});
	});
});

describe('dictionary', () => {
	it('singularises', () => {
		expect(['onions', 'tomatoes', 'berries', 'leaves', 'glass', 'peas'].map(singular)).toEqual([
			'onion',
			'tomato',
			'berry',
			'leaf',
			'glass',
			'pea'
		]);
	});

	it('translates phrases, plurals and drops leading words', () => {
		expect(translate('onions')?.entry.nl).toBe('Uien');
		expect(translate('chicken thighs')?.entry.nl).toBe('Kippendijen');
		expect(translate('baby spinach')?.entry.nl).toBe('Spinazie');
		expect(translate('basmati rice')?.entry.nl).toBe('Basmatirijst');
		expect(translate('garlic cloves')?.entry.nl).toBe('Look');
		expect(translate('zzz unknown')).toBeNull();
	});
});

describe('splitRecipe', () => {
	it('uses headers when present', () => {
		const r = splitRecipe(`Chicken tikka masala
Serves 4

Ingredients
- 2 onions, finely chopped
- 500g boneless chicken thighs
For the sauce:
- 400ml can coconut milk

Method
1. Fry the onions.
2. Add the chicken.`);
		expect(r.name).toBe('Chicken tikka masala');
		expect(r.ingredientLines).toEqual([
			'2 onions, finely chopped',
			'500g boneless chicken thighs',
			'400ml can coconut milk'
		]);
		expect(r.instructions).toBe('1. Fry the onions.\n2. Add the chicken.');
	});

	it('reads French headers', () => {
		const r = splitRecipe(
			'Quiche\n\nIngrédients :\n- 3 œufs\n- 20 cl de crème\n\nPréparation\nBattre les œufs.'
		);
		expect(r.name).toBe('Quiche');
		expect(r.ingredientLines).toEqual(['3 œufs', '20 cl de crème']);
		expect(r.instructions).toBe('Battre les œufs.');
	});

	it('guesses without headers', () => {
		const r = splitRecipe(`Easy pesto pasta
300g pasta
1 jar pesto
a handful of basil
Cook the pasta and stir through the pesto.`);
		expect(r.name).toBe('Easy pesto pasta');
		expect(r.ingredientLines).toEqual(['300g pasta', '1 jar pesto', 'a handful of basil']);
		expect(r.instructions).toBe('Cook the pasta and stir through the pesto.');
	});

	it('reads schema.org JSON-LD', () => {
		const html = `<html><script type="application/ld+json">${JSON.stringify({
			'@context': 'https://schema.org',
			'@graph': [
				{ '@type': 'WebPage' },
				{
					'@type': ['Recipe'],
					name: 'Shakshuka &amp; bread',
					recipeIngredient: ['6 eggs', '1 can chopped tomatoes'],
					recipeInstructions: [{ '@type': 'HowToStep', text: 'Simmer.' }, { text: 'Add eggs.' }]
				}
			]
		})}</script></html>`;
		expect(fromJsonLd(html)).toEqual({
			name: 'Shakshuka & bread',
			ingredientLines: ['6 eggs', '1 can chopped tomatoes'],
			instructions: '1. Simmer.\n2. Add eggs.'
		});
		expect(splitRecipe(html).ingredientLines).toHaveLength(2);
	});

	it('ignores invalid JSON', () => {
		expect(fromJsonLd('{ not json')).toBeNull();
	});
});

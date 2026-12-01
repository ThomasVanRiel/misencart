import { describe, expect, it } from 'vitest';
import { iconColours, iconFor, isRecipeIcon, RECIPE_ICONS, recipeIcon } from './recipe-icons';

describe('iconFor', () => {
	it.each([
		['Kipcurry', 'drumstick'],
		['Tacos', 'sandwich'],
		['Pasta met courgette en spek', 'wheat'],
		['Lasagne', 'wheat'],
		['Spaghetti bolognese', 'wheat'],
		['Witloof met hesp en kaas', 'leafy-green'],
		['Stoofvlees met frietjes', 'cooking-pot'],
		['Tomatensoep met balletjes', 'soup'],
		['Bechamel', 'milk'],
		['Bolognese', 'beef'],
		['Pizza-avond', 'pizza'],
		['Zalm met spinazie', 'fish'],
		['Scampi in looksaus', 'shrimp'],
		['Rijstpap', 'milk'],
		['Hamburgers', 'hamburger'],
		['Croque monsieur', 'sandwich'],
		['Broodjes met kaas', 'sandwich'],
		['Pannenkoeken', 'egg'],
		['Dame blanche', 'ice-cream-bowl'],
		['Bloemkool in de oven', 'leafy-green']
	])('%s → %s', (name, icon) => {
		expect(iconFor(name)).toBe(icon);
	});

	it('ignores accents and case', () => {
		expect(iconFor('VELOUTÉ van pompoen')).toBe('soup');
		expect(iconFor('Béchamel')).toBe('milk');
	});

	it('only matches word-start keywords at the start of a word', () => {
		// "ei" in "klein", "ijs" in "rijst", "vis" in "Davis", "ham" in "Graham"
		expect(iconFor('Kleine hapjes')).toBe('utensils');
		expect(iconFor('Rijst')).toBe('wheat');
		expect(iconFor('Davis special')).toBe('utensils');
		expect(iconFor('Graham crackers')).toBe('utensils');
		expect(iconFor('Gebakken ei')).toBe('egg');
		expect(iconFor('IJsjes')).toBe('ice-cream-bowl');
	});

	it('falls back to knife and fork', () => {
		expect(iconFor('Restjesdag')).toBe('utensils');
		expect(iconFor('')).toBe('utensils');
	});
});

describe('recipeIcon', () => {
	it("prefers the family's pick, ignoring unknown values", () => {
		expect(recipeIcon({ name: 'Lasagne', icon: 'flame' })).toBe('flame');
		expect(recipeIcon({ name: 'Lasagne', icon: null })).toBe('wheat');
		expect(recipeIcon({ name: 'Lasagne', icon: 'rocket' })).toBe('wheat');
	});
});

describe('icons', () => {
	it('every icon has colours for both themes', () => {
		for (const icon of RECIPE_ICONS) {
			expect(isRecipeIcon(icon)).toBe(true);
			const { tile, dot } = iconColours(icon);
			expect(tile).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
			expect(dot).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
		}
	});
});

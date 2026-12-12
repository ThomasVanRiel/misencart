import { describe, expect, it } from 'vitest';
import {
	ICON_GROUPS,
	iconColours,
	iconFor,
	isRecipeIcon,
	RECIPE_ICONS,
	recipeIcon
} from './recipe-icons';

describe('iconFor', () => {
	it.each([
		['Kipcurry', 'drumstick'],
		['Tacos', 'sandwich'],
		['Pasta met courgette en spek', 'pasta'],
		['Lasagne', 'pasta'],
		['Spaghetti bolognese', 'pasta'],
		['Witloof met hesp en kaas', 'leafy-green'],
		['Stoofvlees met frietjes', 'cooking-pot'],
		['Tomatensoep met balletjes', 'soup'],
		['Bechamel', 'sauce'],
		['Bolognese', 'sauce'],
		['Pizza-avond', 'pizza'],
		['Zalm met spinazie', 'fish'],
		['Scampi in looksaus', 'shrimp'],
		['Rijstpap', 'milk'],
		['Hamburgers', 'hamburger'],
		['Croque monsieur', 'sandwich'],
		['Broodjes met kaas', 'sandwich'],
		['Pannenkoeken', 'egg'],
		['Dame blanche', 'ice-cream-bowl'],
		['Bloemkool in de oven', 'broccoli'],
		['Tomatensaus', 'sauce'],
		['Pesto', 'sauce'],
		['Pindasaus', 'sauce'],
		['Kipsalade', 'salad'],
		['Appeltaart', 'cake-slice'],
		['Cupcakes', 'cupcake'],
		['Nasi goreng', 'bowl-chopsticks'],
		['Gebakken rijst', 'bowl-chopsticks'],
		['Champignonroomsaus', 'sauce'],
		['Gevulde paprika', 'pepper'],
		['Aardappelpuree', 'potato'],
		['Stoemp met worst', 'potato'],
		['Mosselen met friet', 'shrimp'],
		['Frietjes', 'fries'],
		['Uiensoep', 'soup'],
		['Chili sin carne', 'cooking-pot'],
		['Linzensalade', 'salad'],
		['Spruitjes met spek', 'sprout'],
		['Kaaskroketten', 'cheese'],
		['Spiegelei met spek', 'egg-fried'],
		['Speculoos', 'cookie'],
		['Oliebollen', 'donut'],
		['Chocomousse', 'dessert'],
		['Guacamole', 'avocado'],
		['Kerstmenu', 'utensils']
	])('%s → %s', (name, icon) => {
		expect(iconFor(name)).toBe(icon);
	});

	it.each([
		['Tomato soup', 'soup'],
		['Beef stew', 'cooking-pot'],
		['Chicken curry', 'drumstick'],
		['Caesar salad', 'salad'],
		['Apple pie', 'cake-slice'],
		['Cottage pie', 'beef'],
		['Spaghetti carbonara', 'pasta'],
		['Fish and chips', 'fish'],
		['Egg fried rice', 'bowl-chopsticks'],
		['Salmon with spinach', 'fish'],
		['Roast cauliflower', 'broccoli'],
		['Lentil soup', 'soup'],
		['Pancakes', 'egg'],
		['Prawn stir-fry', 'shrimp'],
		['Mushroom risotto', 'mushroom'],
		['Pizza night', 'pizza']
	])('%s → %s (English)', (name, icon) => {
		expect(iconFor(name)).toBe(icon);
	});

	it('ignores accents and case', () => {
		expect(iconFor('VELOUTÉ van pompoen')).toBe('soup');
		expect(iconFor('Béchamel')).toBe('sauce');
	});

	it('only matches word-start keywords at the start of a word', () => {
		// "ei" in "klein", "ijs" in "rijst", "vis" in "Davis", "ham" in "Graham"
		expect(iconFor('Kleine hapjes')).toBe('utensils');
		expect(iconFor('Rijst')).toBe('bowl-chopsticks');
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
		expect(recipeIcon({ name: 'Lasagne', icon: null })).toBe('pasta');
		expect(recipeIcon({ name: 'Lasagne', icon: 'rocket' })).toBe('pasta');
		// a linked recipe: the author's pick, unless the family picked their own
		expect(recipeIcon({ name: 'Lasagne', icon: null, linkedIcon: 'soup' })).toBe('soup');
		expect(recipeIcon({ name: 'Lasagne', icon: 'flame', linkedIcon: 'soup' })).toBe('flame');
	});
});

describe('icons', () => {
	it('every icon is in exactly one picker group', () => {
		const grouped = Object.values(ICON_GROUPS).flat();
		expect([...grouped].sort()).toEqual([...RECIPE_ICONS].sort());
	});

	it('every icon has colours for both themes', () => {
		for (const icon of RECIPE_ICONS) {
			expect(isRecipeIcon(icon)).toBe(true);
			const { tile, dot } = iconColours(icon);
			expect(tile).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
			expect(dot).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
		}
	});
});

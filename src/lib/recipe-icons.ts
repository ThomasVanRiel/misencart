/**
 * Recipe icons: a small set of Lucide food icons (https://lucide.dev, ISC), each with a colour
 * family for its dot and the recipe tile. A recipe gets one from its name (`iconFor`), unless the
 * family picked one (`recipes.icon`, optional). Free-text meals ("Pizza-avond") use the name too.
 * Shared by server (validation) and client (drawing); the drawing is in RecipeIcon.svelte.
 */

export const RECIPE_ICONS = [
	'utensils',
	'soup',
	'salad',
	'leafy-green',
	'carrot',
	'wheat',
	'pizza',
	'sandwich',
	'hamburger',
	'beef',
	'ham',
	'drumstick',
	'fish',
	'shrimp',
	'egg',
	'cooking-pot',
	'croissant',
	'cake-slice',
	'ice-cream-bowl',
	'milk',
	'flame'
] as const;
export type RecipeIcon = (typeof RECIPE_ICONS)[number];

export const isRecipeIcon = (value: unknown): value is RecipeIcon =>
	typeof value === 'string' && (RECIPE_ICONS as readonly string[]).includes(value);

type Family =
	'neutral' | 'amber' | 'green' | 'orange' | 'wheat' | 'red' | 'brown' | 'blue' | 'pink';

const FAMILY_OF: Record<RecipeIcon, Family> = {
	utensils: 'neutral',
	soup: 'amber',
	salad: 'green',
	'leafy-green': 'green',
	carrot: 'orange',
	wheat: 'wheat',
	pizza: 'orange',
	sandwich: 'red',
	hamburger: 'red',
	beef: 'red',
	ham: 'red',
	drumstick: 'amber',
	fish: 'blue',
	shrimp: 'blue',
	egg: 'wheat',
	'cooking-pot': 'brown',
	croissant: 'wheat',
	'cake-slice': 'pink',
	'ice-cream-bowl': 'pink',
	milk: 'blue',
	flame: 'red'
};

/** [tile light, tile dark, dot light, dot dark]; tiles keep ink text at ≥ 4.5:1 in both themes */
const FAMILIES: Record<Family, readonly [string, string, string, string]> = {
	neutral: ['#ebe8e3', '#2a2826', '#b3ada5', '#7d776f'],
	amber: ['#f6e2c8', '#322a20', '#ef9a45', '#c97a35'],
	green: ['#dfead0', '#222c20', '#6fae6a', '#5a8f56'],
	orange: ['#f8e0c8', '#33271c', '#ef8a3c', '#c8702f'],
	wheat: ['#f3e8c8', '#302a1c', '#e6b84a', '#b8923a'],
	red: ['#f3d6d0', '#33231f', '#e2694f', '#bf5640'],
	brown: ['#ecdccb', '#2f2720', '#c98a5a', '#a87048'],
	blue: ['#dde7f0', '#222a31', '#6f9fd0', '#5a84b0'],
	pink: ['#f4dde4', '#332329', '#df7f9f', '#b8667f']
};

/** CSS colours for an icon's tile and dot, switching with the light/dark theme. */
export function iconColours(icon: RecipeIcon): { tile: string; dot: string } {
	const [tile, tileDark, dot, dotDark] = FAMILIES[FAMILY_OF[icon]];
	return { tile: `light-dark(${tile}, ${tileDark})`, dot: `light-dark(${dot}, ${dotDark})` };
}

/**
 * Keywords per icon (Dutch, Flemish usage, a few English). Matched inside words, so compounds
 * work ("tomatensoep", "kipcurry"); `^` marks a keyword that must start a word ("^ei" is not
 * "klein"), `$` one that must also end it.
 */
const KEYWORDS: Record<Exclude<RecipeIcon, 'utensils'>, string[]> = {
	soup: ['soep', 'bouillon', 'ramen', 'minestrone', 'veloute', 'curry', 'dahl', 'soup'],
	salad: ['salade', 'slaatje', 'poke', 'salad'],
	'leafy-green': [
		'witloof',
		'spinazie',
		'prei',
		'groente',
		'broccoli',
		'spruit',
		'^kool$',
		'boerenkool',
		'andijvie',
		'asperge',
		'bloemkool',
		'courgette'
	],
	carrot: ['wortel', 'pompoen', 'carrot'],
	wheat: [
		'pasta',
		'spaghetti',
		'lasagne',
		'macaroni',
		'penne',
		'tagliatelle',
		'fusilli',
		'ravioli',
		'gnocchi',
		'noedel',
		'^mie$',
		'rijst',
		'risotto',
		'paella',
		'couscous',
		'^brood',
		'wok'
	],
	pizza: ['pizza', 'flammkuchen', 'focaccia'],
	sandwich: [
		'taco',
		'wrap',
		'burrito',
		'fajita',
		'quesadilla',
		'broodje',
		'sandwich',
		'croque',
		'^toast'
	],
	hamburger: ['burger'],
	beef: [
		'rund',
		'biefstuk',
		'steak',
		'gehakt',
		'bolognese',
		'balletjes',
		'vlees',
		'spareribs',
		'beef'
	],
	ham: ['hesp', '^ham$', 'spek', 'worst', 'chipolata', 'varken', 'ribbetjes'],
	drumstick: ['kip', 'kalkoen', 'eend', 'chicken'],
	fish: ['^vis', 'zalm', 'kabeljauw', 'tonijn', 'pangasius', 'forel', 'makreel', 'sushi', 'fish'],
	shrimp: ['scampi', 'garnaal', 'garnalen', 'mossel', 'zeevruchten', 'kreeft'],
	egg: ['^ei$', '^eieren', 'omelet', 'frittata', 'quiche', 'pannenkoek', 'wafel'],
	'cooking-pot': [
		'stoof',
		'stoverij',
		'goulash',
		'ragout',
		'hutspot',
		'stamppot',
		'chili',
		'hachee',
		'waterzooi',
		'stew'
	],
	croissant: ['croissant', 'ontbijt', 'brunch', 'koffiekoek'],
	'cake-slice': ['taart', 'cake', 'tiramisu', 'dessert', 'mousse', 'crumble', 'brownie', 'koek'],
	'ice-cream-bowl': ['^ijs', 'sorbet', 'dame blanche'],
	milk: ['bechamel', 'saus', '^pap$', 'rijstpap'],
	flame: ['bbq', 'barbecue', 'grill', 'gourmet']
};

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const RULES = Object.entries(KEYWORDS).flatMap(([icon, words]) =>
	words.map((word) => {
		const start = word.startsWith('^');
		const end = word.endsWith('$');
		const text = word.replace(/^\^|\$$/g, '');
		const pattern = new RegExp(`${start ? '(?<![a-z])' : ''}${text}${end ? '(?![a-z])' : ''}`);
		return { icon: icon as RecipeIcon, pattern, length: text.length };
	})
);

/**
 * The icon for a recipe or meal name: the keyword that appears first in the name wins (the dish
 * usually comes first: "Witloof met hesp" is witloof), a longer keyword breaks a tie
 * ("rijstpap" over "rijst"); no keyword gives the plain knife and fork.
 */
export function iconFor(name: string): RecipeIcon {
	const text = fold(name);
	let best: { icon: RecipeIcon; at: number; length: number } | null = null;
	for (const rule of RULES) {
		const at = text.search(rule.pattern);
		if (at < 0) continue;
		if (!best || at < best.at || (at === best.at && rule.length > best.length))
			best = { icon: rule.icon, at, length: rule.length };
	}
	return best?.icon ?? 'utensils';
}

/** The family's choice if there is one, else the one from the name. */
export const recipeIcon = (recipe: { name: string; icon?: string | null }): RecipeIcon =>
	isRecipeIcon(recipe.icon) ? recipe.icon : iconFor(recipe.name);

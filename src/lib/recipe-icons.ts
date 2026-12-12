/**
 * Recipe icons: a small set of Lucide food icons (https://lucide.dev, ISC), each with a colour
 * family for its dot and the recipe tile. A recipe gets one from its name (`iconFor`), unless the
 * family picked one (`recipes.icon`, optional). Free-text meals ("Pizza-avond") use the name too.
 * Shared by server (validation) and client (drawing); the drawing is in RecipeIcon.svelte.
 */

/** In picker order, by group (`ICON_GROUPS`). Stored by name: never rename one, only add. */
export const RECIPE_ICONS = [
	// dishes
	'utensils',
	'soup',
	'salad',
	'cooking-pot',
	'pizza',
	'sandwich',
	'hamburger',
	'bowl-chopsticks',
	'flame',
	'croissant',
	// pasta, grains, potatoes
	'pasta',
	'wheat',
	'potato',
	'fries',
	// vegetables
	'leafy-green',
	'broccoli',
	'carrot',
	'tomato',
	'pepper',
	'mushroom',
	'onion',
	'avocado',
	'bean',
	'sprout',
	// meat, fish, eggs
	'beef',
	'ham',
	'bacon',
	'drumstick',
	'fish',
	'shrimp',
	'egg',
	'egg-fried',
	// sauces and dairy
	'sauce',
	'milk',
	'cheese',
	// fruit and sweet
	'apple',
	'citrus',
	'cherry',
	'cake-slice',
	'cake',
	'cupcake',
	'cookie',
	'donut',
	'dessert',
	'ice-cream-bowl',
	'ice-cream-cone',
	'nut'
] as const;
export type RecipeIcon = (typeof RECIPE_ICONS)[number];

export const isRecipeIcon = (value: unknown): value is RecipeIcon =>
	typeof value === 'string' && (RECIPE_ICONS as readonly string[]).includes(value);

/** The picker's sections; names in nl.recipe.iconGroups. */
export const ICON_GROUPS = {
	dishes: [
		'utensils',
		'soup',
		'salad',
		'cooking-pot',
		'pizza',
		'sandwich',
		'hamburger',
		'bowl-chopsticks',
		'flame',
		'croissant'
	],
	starch: ['pasta', 'wheat', 'potato', 'fries'],
	vegetables: [
		'leafy-green',
		'broccoli',
		'carrot',
		'tomato',
		'pepper',
		'mushroom',
		'onion',
		'avocado',
		'bean',
		'sprout'
	],
	protein: ['beef', 'ham', 'bacon', 'drumstick', 'fish', 'shrimp', 'egg', 'egg-fried'],
	sauces: ['sauce', 'milk', 'cheese'],
	sweet: [
		'apple',
		'citrus',
		'cherry',
		'cake-slice',
		'cake',
		'cupcake',
		'cookie',
		'donut',
		'dessert',
		'ice-cream-bowl',
		'ice-cream-cone',
		'nut'
	]
} as const satisfies Record<string, readonly RecipeIcon[]>;
export type IconGroup = keyof typeof ICON_GROUPS;

type Family =
	'neutral' | 'amber' | 'green' | 'orange' | 'wheat' | 'red' | 'brown' | 'blue' | 'pink';

const FAMILY_OF: Record<RecipeIcon, Family> = {
	utensils: 'neutral',
	soup: 'amber',
	salad: 'green',
	'cooking-pot': 'brown',
	pizza: 'orange',
	sandwich: 'red',
	hamburger: 'red',
	'bowl-chopsticks': 'amber',
	flame: 'red',
	croissant: 'wheat',
	pasta: 'wheat',
	wheat: 'wheat',
	potato: 'brown',
	fries: 'wheat',
	'leafy-green': 'green',
	broccoli: 'green',
	carrot: 'orange',
	tomato: 'red',
	pepper: 'red',
	mushroom: 'brown',
	onion: 'amber',
	avocado: 'green',
	bean: 'brown',
	sprout: 'green',
	beef: 'red',
	ham: 'red',
	bacon: 'red',
	drumstick: 'amber',
	fish: 'blue',
	shrimp: 'blue',
	egg: 'wheat',
	'egg-fried': 'wheat',
	sauce: 'orange',
	milk: 'blue',
	cheese: 'wheat',
	apple: 'red',
	citrus: 'wheat',
	cherry: 'red',
	'cake-slice': 'pink',
	cake: 'pink',
	cupcake: 'pink',
	cookie: 'brown',
	donut: 'pink',
	dessert: 'pink',
	'ice-cream-bowl': 'pink',
	'ice-cream-cone': 'pink',
	nut: 'brown'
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
 * Keywords per icon (Dutch, Flemish usage, and English). Matched inside words, so compounds
 * work ("tomatensoep", "kipcurry"); `^` marks a keyword that must start a word ("^ei" is not
 * "klein"), `$` one that must also end it, and `!` a kind of dish: in a compound it beats the
 * ingredient before it ("tomatensaus" is a sauce, "appeltaart" a cake).
 */
const KEYWORDS: Record<Exclude<RecipeIcon, 'utensils'>, string[]> = {
	soup: [
		'!soep',
		'!bouillon',
		'!veloute',
		'ramen',
		'minestrone',
		'curry',
		'dahl',
		'!soup',
		'chowder'
	],
	salad: ['!salade', '!slaatje', '!salad'],
	'cooking-pot': [
		'!stoof',
		'!stoverij',
		'goulash',
		'ragout',
		'hutspot',
		'stamppot',
		'chili',
		'hachee',
		'waterzooi',
		'casserole',
		'hotpot',
		'!stew',
		'chilli',
		'tagine'
	],
	pizza: ['!pizza', 'flammkuchen', 'focaccia'],
	sandwich: [
		'taco',
		'!wrap',
		'burrito',
		'fajita',
		'quesadilla',
		'!broodje',
		'sandwich',
		'croque',
		'^toast',
		'^sub$',
		'!panini',
		'toastie'
	],
	hamburger: ['!burger'],
	'bowl-chopsticks': [
		'rijst',
		'risotto',
		'paella',
		'^wok',
		'noedel',
		'^mie$',
		'^bami',
		'^nasi',
		'pad thai',
		'loempia',
		'gyoza',
		'dumpling',
		'dim sum',
		'bibimbap',
		'teriyaki',
		'sushi',
		'poke',
		'^bowl',
		'^rice',
		'noodle',
		'stir fry',
		'stir-fry',
		'!fried rice',
		'^pho$',
		'laksa'
	],
	flame: ['bbq', 'barbecue', 'grill', 'gourmet', 'grilled', 'skewer', 'kebab'],
	croissant: ['croissant', 'ontbijt', 'brunch', 'koffiekoek', 'breakfast', 'pastries'],
	pasta: [
		'pasta',
		'spaghetti',
		'lasagne',
		'macaroni',
		'penne',
		'tagliatelle',
		'pappardelle',
		'linguine',
		'fusilli',
		'farfalle',
		'rigatoni',
		'orzo',
		'ravioli',
		'tortellini',
		'cannelloni',
		'gnocchi',
		'carbonara',
		'^mac '
	],
	wheat: [
		'couscous',
		'bulgur',
		'quinoa',
		'polenta',
		'^brood',
		'havermout',
		'granola',
		'muesli',
		'^bread',
		'porridge',
		'^oats',
		'flatbread'
	],
	potato: [
		'aardappel',
		'^patat',
		'krieltjes',
		'stoemp',
		'gratin',
		'kroket',
		'rosti',
		'puree',
		'potato',
		'^mash',
		'jacket'
	],
	fries: ['friet', 'fries', '^chips$'],
	'leafy-green': [
		'witloof',
		'spinazie',
		'prei',
		'groente',
		'^kool$',
		'boerenkool',
		'savooi',
		'andijvie',
		'^sla$',
		'asperge',
		'courgette',
		'aubergine',
		'venkel',
		'spinach',
		'^leek',
		'cabbage',
		'^kale',
		'lettuce',
		'asparagus',
		'fennel',
		'vegetable',
		'greens'
	],
	broccoli: ['broccoli', 'bloemkool', 'romanesco', 'cauliflower'],
	carrot: ['wortel', 'pompoen', 'carrot', 'pumpkin', 'squash'],
	tomato: ['^tomaat', '^tomaten', '^tomaatje', 'tomato', 'gazpacho', 'caprese', 'bruschetta'],
	pepper: ['paprika', '^peper', 'jalapeno', 'pepper'],
	mushroom: [
		'champignon',
		'paddenstoel',
		'oesterzwam',
		'shiitake',
		'porcini',
		'truffel',
		'mushroom'
	],
	onion: ['^ui$', '^uien', 'sjalot', 'onion'],
	avocado: ['avocado', 'guacamole'],
	bean: [
		'^bonen',
		'boontjes',
		'linzen',
		'kikkererwt',
		'erwten',
		'hummus',
		'falafel',
		'beans',
		'lentil',
		'chickpea',
		'^peas',
		'^bean'
	],
	sprout: ['spruit', 'vegan', 'veggie', 'tofu', 'tempeh', 'kiemen'],
	beef: [
		'rund',
		'biefstuk',
		'steak',
		'gehakt',
		'balletjes',
		'vlees',
		'spareribs',
		'beef',
		'meatball',
		'^mince',
		'^ribs',
		'meatloaf',
		'cottage pie',
		'shepherd'
	],
	ham: [
		'hesp',
		'^ham$',
		'worst',
		'saucijs',
		'chipolata',
		'chorizo',
		'salami',
		'varken',
		'ribbetjes',
		'sausage',
		'^pork',
		'hot dog',
		'bratwurst'
	],
	bacon: ['^spek', 'bacon', 'lardon'],
	drumstick: ['kip', 'kalkoen', 'eend', 'chicken', 'turkey', '^duck', '^wings', 'nugget'],
	fish: [
		'^vis',
		'zalm',
		'kabeljauw',
		'tonijn',
		'pangasius',
		'forel',
		'makreel',
		'fish',
		'salmon',
		'^tuna',
		'^cod$',
		'trout',
		'mackerel',
		'haddock'
	],
	shrimp: [
		'scampi',
		'garnaal',
		'garnalen',
		'mossel',
		'zeevruchten',
		'kreeft',
		'prawn',
		'shrimp',
		'mussel',
		'seafood',
		'lobster',
		'^crab'
	],
	egg: [
		'^ei$',
		'^eieren',
		'roerei',
		'omelet',
		'frittata',
		'!quiche',
		'pannenkoek',
		'wafel',
		'^egg$',
		'^eggs',
		'omelette',
		'pancake',
		'waffle',
		'scrambled'
	],
	'egg-fried': ['spiegelei', 'uitsmijter', 'shakshuka', 'fried egg'],
	sauce: [
		'!saus',
		'bechamel',
		'bolognese',
		'^ragu',
		'pesto',
		'dressing',
		'vinaigrette',
		'mayonaise',
		'aioli',
		'^jus$',
		'gravy',
		'hollandaise',
		'bearnaise',
		'salsa',
		'tzatziki',
		'coulis',
		'!sauce',
		'^mayo',
		'!gravy'
	],
	milk: [
		'^pap$',
		'rijstpap',
		'yoghurt',
		'milkshake',
		'smoothie',
		'chocomelk',
		'yogurt',
		'rice pudding'
	],
	cheese: [
		'^kaas',
		'fondue',
		'raclette',
		'mozzarella',
		'^brie$',
		'camembert',
		'^feta',
		'halloumi',
		'cheese'
	],
	apple: ['^appel', 'apple'],
	citrus: ['citroen', 'limoen', 'sinaas', '^lemon', '^lime$'],
	cherry: ['^kers$', '^kersen', '^kriek', 'cherry', 'clafoutis'],
	'cake-slice': [
		'!taart',
		'!cake',
		'tiramisu',
		'crumble',
		'brownie',
		'peperkoek',
		'koek',
		'!^pie$',
		'!^tart$',
		'cheesecake'
	],
	cake: ['verjaardag', 'feest', 'birthday'],
	cupcake: ['cupcake', 'muffin'],
	cookie: ['koekje', 'speculoos', 'cookie', 'biscuit', 'flapjack', 'shortbread'],
	donut: ['donut', 'doughnut', 'oliebol', 'smoutebol', 'beignet', 'berliner'],
	dessert: ['dessert', '!mousse', '!pudding', 'panna cotta', 'creme brulee', 'trifle', 'verrine'],
	'ice-cream-bowl': ['^ijs', 'sorbet', 'dame blanche', 'ice cream', 'gelato'],
	'ice-cream-cone': ['hoorntje', 'cornet', 'softijs'],
	nut: ['^noot', 'noten', 'pinda', 'cashew', 'nuts', 'peanut']
};

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const RULES = Object.entries(KEYWORDS).flatMap(([icon, words]) =>
	words.map((word) => {
		const dish = word.startsWith('!');
		const bare = dish ? word.slice(1) : word;
		const start = bare.startsWith('^');
		const end = bare.endsWith('$');
		const text = bare.replace(/^\^|\$$/g, '');
		const pattern = new RegExp(`${start ? '(?<![a-z])' : ''}${text}${end ? '(?![a-z])' : ''}`);
		return { icon: icon as RecipeIcon, pattern, length: text.length, dish };
	})
);

interface Match {
	icon: RecipeIcon;
	at: number;
	end: number;
	/** where the word holding the keyword starts */
	word: number;
	dish: boolean;
	/** a kind of dish that is a word of its own ("Tomato soup", "Beef stew") */
	head: boolean;
}

/**
 * The icon for a recipe or meal name. A kind of dish written as a word of its own decides
 * ("Tomato soup", "Beef stew"); otherwise the first word with a keyword does (in Dutch the dish
 * usually comes first: "Witloof met hesp" is witloof). Inside that word, a keyword inside a longer one
 * doesn't count ("rijst" in "rijstpap"), a kind of dish beats an ingredient ("tomatensaus"),
 * else the first keyword wins ("kipcurry"). No keyword gives the plain knife and fork.
 */
export function iconFor(name: string): RecipeIcon {
	const text = fold(name);
	const matches: Match[] = [];
	for (const rule of RULES) {
		const at = text.search(rule.pattern);
		if (at < 0) continue;
		let word = at;
		while (word > 0 && /[a-z]/.test(text[word - 1])) word--;
		const end = at + rule.length;
		const head = rule.dish && word === at && !/[a-z]/.test(text[end] ?? '');
		matches.push({ icon: rule.icon, at, end, word, dish: rule.dish, head });
	}
	const counted = matches.filter(
		(m) =>
			!matches.some((o) => o !== m && o.at <= m.at && o.end >= m.end && o.end - o.at > m.end - m.at)
	);
	counted.sort(
		(a, b) =>
			Number(b.head) - Number(a.head) ||
			a.word - b.word ||
			Number(b.dish) - Number(a.dish) ||
			a.at - b.at ||
			b.end - a.end
	);
	return counted[0]?.icon ?? 'utensils';
}

/** The family's choice if there is one, else the author's (linked recipes), else from the name. */
export const recipeIcon = (recipe: {
	name: string;
	icon?: string | null;
	linkedIcon?: string | null;
}): RecipeIcon =>
	isRecipeIcon(recipe.icon)
		? recipe.icon
		: isRecipeIcon(recipe.linkedIcon)
			? recipe.linkedIcon
			: iconFor(recipe.name);

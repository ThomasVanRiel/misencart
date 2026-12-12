import type { Locale } from '../../i18n/locales';
import { normalizeName } from '../../normalize';

/**
 * Cold-start walking-order seed: rough position (0 = entrance, 1 = checkout) of typical
 * product groups in a Belgian/Dutch supermarket, matched by word stems in the product name.
 * Only used until an item has been ticked on a trip.
 */
export const CATEGORY_SEED: { pos: number; stems: string[] }[] = [
	{
		pos: 0.08,
		stems: [
			'appel',
			'peer',
			'banaan',
			'banan',
			'citroen',
			'limoen',
			'sinaas',
			'mandarijn',
			'druif',
			'druiven',
			'aardbei',
			'framboos',
			'bes',
			'kiwi',
			'mango',
			'ananas',
			'meloen',
			'avocado',
			'fruit',
			'apple',
			'pear',
			'banana',
			'lemon',
			'lime',
			'orange',
			'mandarin',
			'clementine',
			'grape',
			'strawberr',
			'raspberr',
			'blueberr',
			'blackberr',
			'berries',
			'pineapple',
			'melon',
			'watermelon',
			'peach',
			'nectarine',
			'plum',
			'cherr',
			'apricot'
		]
	},
	{
		pos: 0.12,
		stems: [
			'tomaat',
			'tomaten',
			'ui',
			'uien',
			'look',
			'prei',
			'wortel',
			'paprika',
			'courgette',
			'aubergine',
			'komkommer',
			'sla',
			'spinazie',
			'broccoli',
			'bloemkool',
			'kool',
			'champignon',
			'aardappel',
			'patat',
			'selder',
			'venkel',
			'radijs',
			'koriander',
			'peterselie',
			'basilicum',
			'bieslook',
			'munt',
			'gember',
			'groente',
			'rucola',
			'witloof',
			'pompoen',
			'erwt',
			'boon',
			'tomato',
			'onion',
			'garlic',
			'leek',
			'carrot',
			'bell pepper',
			'red pepper',
			'green pepper',
			'yellow pepper',
			'zucchini',
			'eggplant',
			'cucumber',
			'lettuce',
			'iceberg',
			'spinach',
			'cauliflower',
			'cabbage',
			'mushroom',
			'potato',
			'celery',
			'fennel',
			'radish',
			'coriander',
			'cilantro',
			'parsley',
			'basil',
			'chive',
			'mint',
			'ginger',
			'vegetable',
			'rocket',
			'arugula',
			'endive',
			'pumpkin',
			'squash',
			'butternut',
			'peas',
			'bean',
			'shallot',
			'spring onion',
			'scallion',
			'kale',
			'sweet potato',
			'beetroot',
			'asparagus',
			'corn on the cob'
		]
	},
	{
		pos: 0.25,
		stems: [
			'brood',
			'stokbrood',
			'pistolet',
			'croissant',
			'koffiekoek',
			'wrap',
			'tortilla',
			'beschuit',
			'bread',
			'loaf',
			'baguette',
			'bagel',
			'bun',
			'pitta',
			'rusk',
			'crumpet'
		]
	},
	{
		pos: 0.38,
		stems: [
			'kip',
			'gehakt',
			'vlees',
			'steak',
			'varken',
			'rund',
			'spek',
			'worst',
			'ham',
			'salami',
			'vis',
			'zalm',
			'tonijn',
			'garnaal',
			'scampi',
			'kippendij',
			'filet',
			'burger',
			'chipolata',
			'chicken',
			'beef',
			'pork',
			'lamb',
			'mince',
			'minced',
			'sausage',
			'bacon',
			'fish',
			'salmon',
			'tuna',
			'cod',
			'prawn',
			'shrimp',
			'turkey',
			'meatball'
		]
	},
	{
		pos: 0.5,
		stems: [
			'pasta',
			'spaghetti',
			'rijst',
			'noedel',
			'bloem',
			'suiker',
			'olie',
			'azijn',
			'saus',
			'ketchup',
			'mayonaise',
			'mosterd',
			'kruiden',
			'peper',
			'zout',
			'komijn',
			'kerrie',
			'paprikapoeder',
			'oregano',
			'bouillon',
			'blik',
			'kokosmelk',
			'passata',
			'puree',
			'soep',
			'conserve',
			'sojasaus',
			'bakpoeder',
			'cornflakes',
			'granen',
			'muesli',
			'havermout',
			'confituur',
			'choco',
			'pindakaas',
			'honing',
			'rice',
			'noodle',
			'flour',
			'sugar',
			'oil',
			'vinegar',
			'sauce',
			'ketchup',
			'mayo',
			'mustard',
			'herbs',
			'pepper',
			'salt',
			'cumin',
			'curry',
			'oregano',
			'stock',
			'broth',
			'canned',
			'tinned',
			'coconut milk',
			'tomato paste',
			'tomato puree',
			'chopped tomatoes',
			'soup',
			'soy sauce',
			'fish sauce',
			'baking powder',
			'cereal',
			'oats',
			'porridge',
			'jam',
			'honey',
			'peanut butter',
			'chicken stock',
			'stock cube'
		]
	},
	{
		pos: 0.6,
		stems: [
			'koffie',
			'thee',
			'koek',
			'chocolade',
			'chips',
			'snoep',
			'noten',
			'graanre',
			'cracker',
			'coffee',
			'tea',
			'biscuit',
			'cookie',
			'chocolate',
			'crisps',
			'candy',
			'sweets',
			'nuts',
			'peanut'
		]
	},
	{
		pos: 0.7,
		stems: [
			'melk',
			'yoghurt',
			'kaas',
			'boter',
			'room',
			'eieren',
			'ei',
			'platte kaas',
			'pudding',
			'margarine',
			'mozzarella',
			'feta',
			'parmezaan',
			'crème',
			'creme',
			'skyr',
			'kwark',
			'milk',
			'yogurt',
			'cheese',
			'butter',
			'cream',
			'egg',
			'eggs',
			'sour cream',
			'cream cheese',
			'parmesan',
			'cheddar',
			'quark',
			'buttermilk'
		]
	},
	{
		pos: 0.78,
		stems: [
			'water',
			'cola',
			'frisdrank',
			'sap',
			'bier',
			'wijn',
			'limonade',
			'spuitwater',
			'juice',
			'soda',
			'beer',
			'wine',
			'lemonade',
			'sparkling water'
		]
	},
	{
		pos: 0.85,
		stems: [
			'wc-papier',
			'toiletpapier',
			'keukenrol',
			'afwas',
			'wasmiddel',
			'zeep',
			'shampoo',
			'tandpasta',
			'vuilniszak',
			'zakken',
			'aluminium',
			'folie',
			'spons',
			'luier',
			'deodorant',
			'toilet paper',
			'toilet roll',
			'kitchen roll',
			'paper towel',
			'washing-up',
			'dish soap',
			'dishwasher',
			'detergent',
			'soap',
			'toothpaste',
			'bin bag',
			'bin bags',
			'trash bag',
			'foil',
			'cling film',
			'sponge',
			'nappies',
			'diaper',
			'deodorant'
		]
	},
	{
		pos: 0.92,
		stems: [
			'diepvries',
			'ijs',
			'frieten',
			'pizza',
			'ijsblokjes',
			'erwtjes diepvries',
			'frozen',
			'ice cream',
			'fries',
			'ice cubes',
			'fish fingers'
		]
	}
];

/**
 * The longest stem decides: "kippenbouillon" is not chicken. A stem that ends the name beats
 * one before it, as a name ends in what the product is ("chicken stock", "tomato sauce"). With
 * `compounds`, a stem of 4+ letters also matches the end of a word, as Dutch compounds end in
 * what they are ("stoofvlees", "roomboter").
 */
function seedMatch(name: string, stems: readonly string[], compounds = false): number {
	const n = normalizeName(name);
	const own = n.split(/[ -]/).filter((w) => w.length >= 2);
	const last = own.length - 1;
	let best = 0;
	for (const stem of stems) {
		let score = 0;
		if (stem.includes(' ') || stem.includes('-')) {
			const at = n.lastIndexOf(stem);
			// at the end, give or take a plural ("bell peppers")
			if (at >= 0)
				score = stem.length + (/^(e?s)?$/.test(n.slice(at + stem.length)) ? LAST_WORD : 0);
		} else {
			own.forEach((w, i) => {
				const hit =
					w === stem ||
					(stem.length >= 3 && w.startsWith(stem)) ||
					(compounds && stem.length >= 4 && w.endsWith(stem));
				if (hit) score = Math.max(score, stem.length + (i === last ? LAST_WORD : 0));
			});
		}
		if (score > best) best = score;
	}
	return best;
}

/** What a match on the name's last word adds: more than any stem is long. */
const LAST_WORD = 1000;

/** The seed position of a product's group by word stem, or null when no stem matches. */
export function seedPosition(name: string): number | null {
	let best: { pos: number; len: number } | null = null;
	for (const cat of CATEGORY_SEED) {
		const len = seedMatch(name, cat.stems);
		if (len && (!best || len > best.len)) best = { pos: cat.pos, len };
	}
	return best?.pos ?? null;
}

/** Groups that go off within days once opened: fruit, vegetables and herbs, fresh dairy. */
const FRESH_POSITIONS = new Set([0.08, 0.12, 0.7]);

/** Fresh by group, but keeps for weeks: no use hinting at leftovers. */
const KEEPS = [
	'ui',
	'uien',
	'sjalot',
	'look',
	'aardappel',
	'patat',
	'wortel',
	'pompoen',
	'gember',
	'citroen',
	'limoen',
	'appel',
	'sinaas',
	'mandarijn',
	'banaan',
	'banan',
	'eieren',
	'ei',
	'boter',
	'margarine',
	'parmezaan',
	'kaas',
	'onion',
	'shallot',
	'garlic',
	'potato',
	'carrot',
	'pumpkin',
	'squash',
	'ginger',
	'lemon',
	'lime',
	'apple',
	'orange',
	'mandarin',
	'banana',
	'eggs',
	'butter',
	'parmesan',
	'cheese',
	'cheddar'
];
/** ...though these cheeses don't. */
const SOFT_CHEESE = [
	'mozzarella',
	'feta',
	'ricotta',
	'mascarpone',
	'burrata',
	'platte kaas',
	'verse kaas',
	'cottage cheese',
	'cream cheese',
	'fresh cheese'
];

/**
 * A product that is likely half left over once used for one meal, guessed from its name:
 * fresh produce, herbs and fresh dairy that don't keep long. Products with a date count as
 * fresh too (the caller checks that).
 */
export function isFresh(name: string): boolean {
	const pos = seedPosition(name);
	if (pos === null || !FRESH_POSITIONS.has(pos)) return false;
	if (seedMatch(name, SOFT_CHEESE)) return true;
	return seedMatch(name, KEEPS) === 0;
}

/**
 * The categories a family starts with, and the word stems that put a product in one
 * automatically until someone (or an assistant) picks another. Names are the family's own
 * data afterwards (renamed, removed, or added to); `key` keeps the stems working after a rename.
 * Herbs, spices and snacks are left out on purpose: no default fits every family.
 */
export const CATEGORY_DEFAULTS = [
	{
		key: 'produce',
		name: { en: 'Fruit & veg', nl: 'Groenten & fruit', fr: 'Fruits et légumes' },
		hue: 110,
		stems: [
			...CATEGORY_SEED[0].stems,
			...CATEGORY_SEED[1].stems.filter((s) => s !== 'boon'),
			'sjalot',
			'ijsbergsla',
			'waterkers',
			'veldsla',
			'lente-ui',
			'bonen',
			'sperzieb',
			'boontjes',
			'citroengras',
			'dragon',
			'tijm',
			'rozemarijn',
			'dille',
			'scallion',
			'watercress',
			'lemongrass',
			'tarragon',
			'thyme',
			'rosemary',
			'dill',
			'green bean'
		]
	},
	{
		key: 'bread',
		name: { en: 'Bread', nl: 'Brood', fr: 'Pain' },
		hue: 38,
		stems: [
			...CATEGORY_SEED[2].stems,
			'baguette',
			'sandwich',
			'toast',
			'pita',
			'naan',
			'ciabatta',
			'sandwich',
			'toast',
			'wrap'
		]
	},
	{
		key: 'meat',
		name: { en: 'Meat & fish', nl: 'Vlees & vis', fr: 'Viande et poisson' },
		hue: 0,
		stems: [
			'kip',
			'kippendij',
			'kippenbout',
			'gehakt',
			'vlees',
			'steak',
			'varken',
			'rund',
			'lam',
			'kalkoen',
			'spek',
			'braadworst',
			'chipolata',
			'burger',
			'vis',
			'zalm',
			'kabeljauw',
			'garnaal',
			'scampi',
			'mosselen',
			'filet',
			'chicken',
			'chicken thigh',
			'chicken breast',
			'mince',
			'minced',
			'beef',
			'pork',
			'lamb',
			'turkey',
			'bacon',
			'sausage',
			'steak',
			'burger',
			'fish',
			'salmon',
			'cod',
			'prawn',
			'shrimp',
			'mussel'
		]
	},
	{
		key: 'deli',
		name: { en: 'Deli', nl: 'Charcuterie', fr: 'Charcuterie' },
		hue: 330,
		stems: [
			'ham',
			'hesp',
			'salami',
			'chorizo',
			'prosciutto',
			'parmaham',
			'mortadella',
			'pastrami',
			'rosbief',
			'pate',
			'paté',
			'preparé',
			'prepare',
			'filet americain',
			'worst',
			'boulogne',
			'ham',
			'prosciutto',
			'roast beef',
			'pate',
			'cold cuts'
		]
	},
	{
		key: 'dairy',
		name: { en: 'Dairy', nl: 'Zuivel', fr: 'Produits laitiers' },
		hue: 215,
		stems: [
			...CATEGORY_SEED[6].stems,
			'karnemelk',
			'roomkaas',
			'mascarpone',
			'ricotta',
			'burrata',
			'gruyère',
			'gruyere',
			'emmental',
			'cheddar',
			'gouda',
			'brie',
			'buttermilk',
			'cream cheese',
			'parmesan',
			'cheddar'
		]
	},
	{
		key: 'pasta',
		name: { en: 'Pasta & rice', nl: 'Deegwaren', fr: 'Pâtes et riz' },
		hue: 55,
		stems: [
			'pasta',
			'spaghetti',
			'penne',
			'tagliatelle',
			'fusilli',
			'farfalle',
			'macaroni',
			'lasagne',
			'ravioli',
			'tortellini',
			'gnocchi',
			'orzo',
			'vermicelli',
			'noedel',
			'mie',
			'rijst',
			'couscous',
			'bulgur',
			'quinoa',
			'rice',
			'noodle',
			'pasta'
		]
	},
	{
		key: 'baking',
		name: { en: 'Baking', nl: 'Bakspullen', fr: 'Pâtisserie' },
		hue: 280,
		stems: [
			'bloem',
			'zelfrijzend',
			'suiker',
			'poedersuiker',
			'basterdsuiker',
			'bakpoeder',
			'baksoda',
			'gist',
			'vanille',
			'cacao',
			'maizena',
			'bakchocolade',
			'amandelpoeder',
			'chocoladedruppels',
			'flour',
			'self-raising',
			'sugar',
			'icing sugar',
			'brown sugar',
			'baking powder',
			'baking soda',
			'bicarbonate',
			'yeast',
			'vanilla',
			'cocoa',
			'cornflour',
			'cornstarch',
			'chocolate chips',
			'ground almonds'
		]
	},
	{
		key: 'pantry',
		name: { en: 'Tins & sauces', nl: 'Conserven & sauzen', fr: 'Conserves et sauces' },
		hue: 20,
		stems: [
			'saus',
			'ketchup',
			'mayonaise',
			'mosterd',
			'passata',
			'tomatenpuree',
			'tomatenblokjes',
			'blik',
			'kokosmelk',
			'conserve',
			'sojasaus',
			'bouillon',
			'kippenbouillon',
			'pesto',
			'olijf',
			'augurk',
			'azijn',
			'olie',
			'tonijn',
			'kikkererwt',
			'currypasta',
			'pindakaas',
			'sauce',
			'ketchup',
			'mayo',
			'mustard',
			'passata',
			'tomato paste',
			'tomato puree',
			'chopped tomatoes',
			'canned',
			'tinned',
			'coconut milk',
			'soy sauce',
			'fish sauce',
			'stock',
			'broth',
			'chicken stock',
			'stock cube',
			'pesto',
			'olive',
			'gherkin',
			'pickle',
			'vinegar',
			'oil',
			'tuna',
			'chickpea',
			'curry paste',
			'peanut butter'
		]
	},
	{
		key: 'frozen',
		name: { en: 'Frozen', nl: 'Diepvries', fr: 'Surgelés' },
		hue: 190,
		stems: [...CATEGORY_SEED[9].stems, 'roomijs', 'vissticks', 'frozen peas', 'fish fingers']
	},
	{
		key: 'drinks',
		name: { en: 'Drinks', nl: 'Drank', fr: 'Boissons' },
		hue: 245,
		stems: [...CATEGORY_SEED[7].stems, 'koffie', 'thee', 'coffee', 'tea']
	},
	{
		key: 'household',
		name: { en: 'Household', nl: 'Huishouden', fr: 'Entretien' },
		hue: 160,
		stems: [...CATEGORY_SEED[8].stems, 'batterij', 'kaars', 'battery', 'batteries', 'candle']
	}
] as const satisfies readonly {
	key: string;
	name: Record<Locale, string>;
	hue: number;
	stems: readonly string[];
}[];

export type CategoryKey = (typeof CATEGORY_DEFAULTS)[number]['key'];

/** Spices and snacks: no default fits, and these beat a shorter stem ("paprikapoeder"). */
const NO_DEFAULT = [
	'paprikapoeder',
	'currypoeder',
	'kerriepoeder',
	'knoflookpoeder',
	'uienpoeder',
	'peper',
	'zout',
	'komijn',
	'kaneel',
	'nootmuskaat',
	'chocolade',
	'chips',
	'snoep',
	'koek',
	'curry powder',
	'chili powder',
	'chilli powder',
	'garlic powder',
	'onion powder',
	'pepper',
	'salt',
	'cumin',
	'cinnamon',
	'nutmeg',
	'paprika powder',
	'chocolate',
	'crisps',
	'candy',
	'sweets',
	'biscuit',
	'cookie'
];

/** The default category a product's name points to (longest stem wins), or null. */
export function seedCategoryKey(name: string): CategoryKey | null {
	let best: { key: CategoryKey; len: number } | null = null;
	for (const cat of CATEGORY_DEFAULTS) {
		const len = seedMatch(name, cat.stems, true);
		if (len && (!best || len > best.len)) best = { key: cat.key, len };
	}
	if (best && seedMatch(name, NO_DEFAULT, true) >= best.len) return null;
	return best?.key ?? null;
}

/**
 * A product's category: the one a person or assistant picked (also "none"), else the active
 * category whose key its name matches.
 */
export function effectiveCategory(
	item: { name: string; categoryId: number | null; categorySource: string | null },
	byKey: ReadonlyMap<string, number>,
	active: ReadonlySet<number>
): number | null {
	if (item.categorySource)
		return item.categoryId && active.has(item.categoryId) ? item.categoryId : null;
	const key = seedCategoryKey(item.name);
	return key ? (byKey.get(key) ?? null) : null;
}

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
			'fruit'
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
			'boon'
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
			'beschuit'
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
			'chipolata'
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
			'honing'
		]
	},
	{
		pos: 0.6,
		stems: ['koffie', 'thee', 'koek', 'chocolade', 'chips', 'snoep', 'noten', 'graanre', 'cracker']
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
			'kwark'
		]
	},
	{
		pos: 0.78,
		stems: ['water', 'cola', 'frisdrank', 'sap', 'bier', 'wijn', 'limonade', 'spuitwater']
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
			'deodorant'
		]
	},
	{ pos: 0.92, stems: ['diepvries', 'ijs', 'frieten', 'pizza', 'ijsblokjes', 'erwtjes diepvries'] }
];

/**
 * The longest stem decides: "kippenbouillon" is not chicken. With `compounds`, a stem of 4+
 * letters also matches the end of a word, as Dutch compounds end in what they are
 * ("stoofvlees", "roomboter").
 */
function seedMatch(name: string, stems: readonly string[], compounds = false): number {
	const n = normalizeName(name);
	const own = n.split(/[ -]/).filter((w) => w.length >= 2);
	let best = 0;
	for (const stem of stems) {
		const hit =
			own.some(
				(w) =>
					w === stem ||
					(stem.length >= 3 && w.startsWith(stem)) ||
					(compounds && stem.length >= 4 && w.endsWith(stem))
			) || (stem.includes(' ') || stem.includes('-') ? n.includes(stem) : false);
		if (hit && stem.length > best) best = stem.length;
	}
	return best;
}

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
	'kaas'
];
/** ...though these cheeses don't. */
const SOFT_CHEESE = [
	'mozzarella',
	'feta',
	'ricotta',
	'mascarpone',
	'burrata',
	'platte kaas',
	'verse kaas'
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
		name: 'Groenten & fruit',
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
			'dille'
		]
	},
	{
		key: 'bread',
		name: 'Brood',
		hue: 38,
		stems: [...CATEGORY_SEED[2].stems, 'baguette', 'sandwich', 'toast', 'pita', 'naan', 'ciabatta']
	},
	{
		key: 'meat',
		name: 'Vlees & vis',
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
			'filet'
		]
	},
	{
		key: 'deli',
		name: 'Charcuterie',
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
			'boulogne'
		]
	},
	{
		key: 'dairy',
		name: 'Zuivel',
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
			'brie'
		]
	},
	{
		key: 'pasta',
		name: 'Deegwaren',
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
			'quinoa'
		]
	},
	{
		key: 'baking',
		name: 'Bakspullen',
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
			'chocoladedruppels'
		]
	},
	{
		key: 'pantry',
		name: 'Conserven & sauzen',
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
			'pindakaas'
		]
	},
	{
		key: 'frozen',
		name: 'Diepvries',
		hue: 190,
		stems: [...CATEGORY_SEED[9].stems, 'roomijs', 'vissticks']
	},
	{
		key: 'drinks',
		name: 'Drank',
		hue: 245,
		stems: [...CATEGORY_SEED[7].stems, 'koffie', 'thee']
	},
	{
		key: 'household',
		name: 'Huishouden',
		hue: 160,
		stems: [...CATEGORY_SEED[8].stems, 'batterij', 'kaars']
	}
] as const satisfies readonly {
	key: string;
	name: string;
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
	'koek'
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

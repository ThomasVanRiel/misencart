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

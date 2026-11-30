import { describe, expect, it } from 'vitest';
import {
	confidentMatch,
	createIndex,
	didYouMean,
	editDistance,
	matchText,
	type Searchable
} from './search';

const item = (id: number, name: string, extra: Partial<Searchable> = {}): Searchable => ({
	id,
	name,
	aliases: [],
	freq: 0,
	lastAddedAt: null,
	...extra
});

const catalog = [
	item(1, 'Tomaten', { freq: 5 }),
	item(2, 'Kerstomaatjes'),
	item(3, 'Kippendijen'),
	item(4, 'Uien', { aliases: ['onions', 'ui'] }),
	item(5, 'Rode uien'),
	item(6, 'Koriander'),
	item(7, 'Melk', { freq: 9 }),
	item(8, 'Crème fraîche'),
	item(9, 'Wc-papier'),
	item(10, 'Tomatenpuree')
];
const index = createIndex(catalog);
const names = (q: string) => index.search(q).map((r) => r.item.name);

describe('editDistance', () => {
	it('counts insertions, deletions, substitutions and transpositions', () => {
		expect(editDistance('tomaten', 'tomaten')).toBe(0);
		expect(editDistance('tomaaten', 'tomaten')).toBe(1);
		expect(editDistance('tomten', 'tomaten')).toBe(1);
		expect(editDistance('tomazen', 'tomaten')).toBe(1);
		expect(editDistance('tomtaen', 'tomaten')).toBe(1);
		expect(editDistance('koraindre', 'koriander')).toBe(2);
	});

	it('bails out early above the limit', () => {
		expect(editDistance('abc', 'xyzxyz', 1)).toBe(2);
	});
});

describe('matchText', () => {
	it('classifies matches', () => {
		expect(matchText('tomaten', 'tomaten')?.kind).toBe('exact');
		expect(matchText('toma', 'tomaten')?.kind).toBe('prefix');
		expect(matchText('uien', 'rode uien')?.kind).toBe('word');
		expect(matchText('papier', 'wc-papier')?.kind).toBe('word');
		expect(matchText('tomaat', 'kerstomaatjes')?.kind).toBe('substring');
		expect(matchText('tomaaten', 'tomaten')?.kind).toBe('typo');
		expect(matchText('kpdj', 'kippendijen')?.kind).toBe('subsequence');
	});

	it('does not allow typos in very short queries', () => {
		expect(matchText('mlk', 'melk')?.kind).toBe('subsequence');
		expect(matchText('xyz', 'melk')).toBeNull();
	});

	it('only starts a subsequence at a word start', () => {
		expect(matchText('pdj', 'kippendijen')).toBeNull();
	});
});

describe('search', () => {
	it('tolerates typos ("tomaaten" → Tomaten)', () => {
		expect(names('tomaaten')[0]).toBe('Tomaten');
	});

	it('finds shortcuts by subsequence ("kpdj" → Kippendijen)', () => {
		expect(names('kpdj')).toEqual(['Kippendijen']);
	});

	it('ranks prefix above substring', () => {
		expect(names('toma')).toEqual(['Tomaten', 'Tomatenpuree', 'Kerstomaatjes']);
	});

	it('ignores case and accents', () => {
		expect(names('CREME')[0]).toBe('Crème fraîche');
	});

	it('matches aliases and reports them', () => {
		const [r] = index.search('onions');
		expect(r.item.name).toBe('Uien');
		expect(r.viaAlias).toBe(true);
		expect(r.matched).toBe('onions');
	});

	it('prefers a name match over an equally good alias match', () => {
		const idx = createIndex([item(1, 'Ui'), item(2, 'Uien', { aliases: ['ui'] })]);
		expect(idx.search('ui')[0].item.name).toBe('Ui');
	});

	it('breaks ties by frequency', () => {
		const idx = createIndex([item(1, 'Kaas jong'), item(2, 'Kaas oud', { freq: 3 })]);
		expect(idx.search('kaas').map((r) => r.item.name)).toEqual(['Kaas oud', 'Kaas jong']);
	});

	it('breaks remaining ties by recency', () => {
		const idx = createIndex([
			item(1, 'Brood wit', { lastAddedAt: '2026-01-01T00:00:00.000Z' }),
			item(2, 'Brood bio', { lastAddedAt: '2026-02-01T00:00:00.000Z' })
		]);
		expect(idx.search('brood')[0].item.name).toBe('Brood bio');
	});

	it('returns highlight ranges on the display name', () => {
		const [r] = index.search('kpdj');
		expect(r.highlight).toEqual([
			[0, 1],
			[2, 3],
			[6, 7],
			[8, 9]
		]);
		expect(index.search('tomaat').find((x) => x.item.name === 'Kerstomaatjes')?.highlight).toEqual([
			[4, 10]
		]);
	});

	it('returns nothing for an empty query', () => {
		expect(index.search('  ')).toEqual([]);
	});

	it('finds exact names and aliases', () => {
		expect(index.exact('UIEN')?.id).toBe(4);
		expect(index.exact('onions')?.id).toBe(4);
		expect(index.exact('uie')).toBeUndefined();
	});
});

describe('didYouMean', () => {
	it('suggests the typo match when creating something new', () => {
		expect(didYouMean(index.search('tomaaten'))?.name).toBe('Tomaten');
	});

	it('suggests nothing when the query already exists', () => {
		expect(didYouMean(index.search('tomaten'))).toBeUndefined();
	});

	it('suggests nothing for unrelated input', () => {
		expect(didYouMean(index.search('graanrepen'))).toBeUndefined();
	});
});

describe('confidentMatch', () => {
	it('accepts exact and typo matches', () => {
		expect(confidentMatch(index.search('melk'))?.item.name).toBe('Melk');
		expect(confidentMatch(index.search('tomaaten'))?.item.name).toBe('Tomaten');
	});

	it('rejects partial matches so new products can be created', () => {
		expect(confidentMatch(index.search('tomaat'))).toBeUndefined();
		expect(confidentMatch(index.search('graanrepen'))).toBeUndefined();
	});
});

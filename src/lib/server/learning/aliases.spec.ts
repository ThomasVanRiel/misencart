import { describe, expect, it } from 'vitest';
import { learnAliases, type KnownItem, type SearchPick } from './aliases';

const items: KnownItem[] = [
	{ id: 1, normalizedName: 'tomaten', normalizedAliases: [] },
	{ id: 2, normalizedName: 'kippendijen', normalizedAliases: ['kip'] },
	{ id: 3, normalizedName: 'uien', normalizedAliases: [] }
];

const pick = (query: string, itemId: number, kind: SearchPick['kind'] = 'typo'): SearchPick => ({
	query,
	itemId,
	kind
});

describe('learnAliases', () => {
	it('needs two picks of the same query for the same product', () => {
		expect(learnAliases([pick('tomaaten', 1)], items)).toEqual([]);
		expect(learnAliases([pick('tomaaten', 1), pick('Tomaaten ', 1)], items)).toEqual([
			{ itemId: 1, alias: 'tomaaten' }
		]);
	});

	it('learns after one explicit "Bedoel je" confirmation', () => {
		expect(learnAliases([pick('tomatos', 1, 'suggested')], items)).toEqual([
			{ itemId: 1, alias: 'tomatos' }
		]);
	});

	it('learns subsequence shortcuts', () => {
		expect(
			learnAliases([pick('kpdj', 2, 'subsequence'), pick('kpdj', 2, 'subsequence')], items)
		).toEqual([{ itemId: 2, alias: 'kpdj' }]);
	});

	it('skips prefixes of the name, which search finds anyway', () => {
		expect(learnAliases([pick('toma', 1, 'prefix'), pick('toma', 1, 'prefix')], items)).toEqual([]);
	});

	it('skips short queries', () => {
		expect(learnAliases([pick('ui', 3, 'suggested')], items)).toEqual([]);
	});

	it('skips queries that are already a name or alias', () => {
		expect(learnAliases([pick('kip', 2), pick('kip', 2)], items)).toEqual([]);
		expect(learnAliases([pick('uien', 1), pick('uien', 1)], items)).toEqual([]);
	});

	it('picks the most-picked product when a query was used for several', () => {
		const picks = [pick('rode', 3), pick('rode', 1), pick('rode', 3)];
		expect(learnAliases(picks, items)).toEqual([{ itemId: 3, alias: 'rode' }]);
	});

	it('ignores picks of unknown (deleted) products', () => {
		expect(learnAliases([pick('xyzt', 99), pick('xyzt', 99)], items)).toEqual([]);
	});

	it('handles no picks (cold start)', () => {
		expect(learnAliases([], items)).toEqual([]);
	});
});

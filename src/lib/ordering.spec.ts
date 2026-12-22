import { describe, expect, it } from 'vitest';
import { groupByCategory, groupByOrder, sortByLastAdded, type EntryOrder } from './ordering';

const e = (name: string, pos: number, placed: boolean, gapBefore = false) => ({
	name,
	order: { pos, placed, gapBefore } satisfies EntryOrder
});

describe('groupByOrder', () => {
	it('puts unplaced items first and sorts placed ones by position', () => {
		const g = groupByOrder([
			e('Melk', 0.7, true),
			e('Graanrepen', 0.6, false),
			e('Uien', 0.1, true, true)
		]);
		expect(g.unplaced.map((x) => x.name)).toEqual(['Graanrepen']);
		expect(g.placed.map((x) => [x.entry.name, x.gapBefore])).toEqual([
			['Uien', false], // no separator before the first row
			['Melk', false]
		]);
	});

	it('shows gaps between placed items', () => {
		const g = groupByOrder([e('Uien', 0.1, true), e('Kip', 0.4, true, true), e('Melk', 0.7, true)]);
		expect(g.placed.map((x) => x.gapBefore)).toEqual([false, true, false]);
	});

	it('cold start: nothing placed yet, so one list in estimated order', () => {
		const g = groupByOrder([e('Melk', 0.7, false), e('Uien', 0.1, false)]);
		expect(g.unplaced).toEqual([]);
		expect(g.placed.map((x) => x.entry.name)).toEqual(['Uien', 'Melk']);
	});

	it('breaks ties by name', () => {
		const g = groupByOrder([e('Peer', 0.5, true), e('Appel', 0.5, true)]);
		expect(g.placed.map((x) => x.entry.name)).toEqual(['Appel', 'Peer']);
	});
});

describe('groupByCategory', () => {
	const cats = [
		{ id: 2, name: 'Groenten' },
		{ id: 1, name: 'Zuivel' },
		{ id: 3, name: 'Brood' }
	];
	const c = (name: string, categoryId: number | null) => ({ name, categoryId });

	it("follows the family's category order, alphabetical within, without a category last", () => {
		const g = groupByCategory(
			[
				c('melk', 1),
				c('Uien', 2),
				c('Afwasmiddel', null),
				c('Boter', 1),
				c('appels', 2),
				c('Batterijen', null)
			],
			cats
		);
		expect(g.map((x) => [x.category?.name ?? null, x.entries.map((e) => e.name)])).toEqual([
			['Groenten', ['appels', 'Uien']],
			['Zuivel', ['Boter', 'melk']],
			[null, ['Afwasmiddel', 'Batterijen']]
		]);
	});

	it('leaves out empty groups and puts an unknown category with the uncategorised', () => {
		const g = groupByCategory([c('Kaas', 9)], cats);
		expect(g).toEqual([{ category: null, entries: [c('Kaas', 9)] }]);
	});
});

describe('sortByLastAdded', () => {
	it('puts the newest first, and at the same moment the later one, without changing the input', () => {
		const e = (name: string, minute: number) => ({
			name,
			lastAddedAt: `2026-12-01T10:0${minute}:00.000Z`
		});
		const entries = [e('Melk', 5), e('Uien', 1), e('Kip', 3), e('Rijst', 3)];
		expect(sortByLastAdded(entries).map((x) => x.name)).toEqual(['Melk', 'Rijst', 'Kip', 'Uien']);
		expect(entries[0].name).toBe('Melk');
		expect(entries[3].name).toBe('Rijst');
	});
});

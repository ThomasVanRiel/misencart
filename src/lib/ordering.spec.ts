import { describe, expect, it } from 'vitest';
import { groupByOrder, type EntryOrder } from './ordering';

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

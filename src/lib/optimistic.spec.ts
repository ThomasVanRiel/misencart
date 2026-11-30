import { describe, expect, it } from 'vitest';
import { applyPending, type ViewState } from './optimistic';

const view: ViewState = {
	lists: [
		{ id: 1, kind: 'weekly', openCount: 1 },
		{ id: 2, kind: 'bulk', openCount: 0 }
	],
	entries: [
		{
			id: 10,
			listId: 1,
			itemId: 100,
			name: 'Tomaten',
			qty: [{ value: 6, unit: null }],
			createdAt: '2026-11-30T08:00:00.000Z',
			addedBy: [],
			meals: [],
			mealIds: []
		}
	],
	catalog: [
		{ id: 100, name: 'Tomaten', aliases: [], freq: 1, lastAddedAt: null },
		{ id: 101, name: 'Uien', aliases: ['onions'], freq: 0, lastAddedAt: null }
	]
};

describe('applyPending', () => {
	it('returns the view unchanged without pending mutations', () => {
		expect(applyPending(view, [])).toBe(view);
	});

	it('merges an add into the open entry', () => {
		const v = applyPending(view, [
			{
				id: 'm1-xxxxxx',
				type: 'add',
				listId: 1,
				item: { id: 100 },
				qty: [{ value: 2, unit: null }]
			}
		]);
		expect(v.entries).toHaveLength(1);
		expect(v.entries[0].qty).toEqual([{ value: 8, unit: null }]);
		expect(view.entries[0].qty).toEqual([{ value: 6, unit: null }]);
	});

	it('adds a pending entry for a known product by alias, and for a new name', () => {
		const v = applyPending(view, [
			{ id: 'm1-xxxxxx', type: 'add', listId: 1, item: { name: 'Onions' }, qty: [] },
			{ id: 'm2-xxxxxx', type: 'add', listId: 1, item: { name: 'graanrepen' }, qty: [] }
		]);
		expect(v.entries.map((e) => [e.name, e.pending])).toEqual([
			['Tomaten', undefined],
			['Uien', true],
			['Graanrepen', true]
		]);
		expect(v.lists[0].openCount).toBe(3);
	});

	it('adds to the right list', () => {
		const v = applyPending(view, [
			{ id: 'm1-xxxxxx', type: 'add', listId: 2, item: { id: 100 }, qty: [] }
		]);
		expect(v.entries).toHaveLength(2);
		expect(v.lists.map((l) => l.openCount)).toEqual([1, 1]);
	});

	it('hides ticked and removed entries and applies amount changes', () => {
		expect(applyPending(view, [{ id: 'm1-xxxxxx', type: 'tick', entryId: 10 }]).entries).toEqual(
			[]
		);
		expect(applyPending(view, [{ id: 'm1-xxxxxx', type: 'remove', entryId: 10 }]).entries).toEqual(
			[]
		);
		expect(
			applyPending(view, [
				{ id: 'm1-xxxxxx', type: 'set_qty', entryId: 10, qty: [{ value: 1, unit: 'kg' }] }
			]).entries[0].qty
		).toEqual([{ value: 1, unit: 'kg' }]);
	});
});

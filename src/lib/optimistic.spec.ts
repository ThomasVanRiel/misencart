import { describe, expect, it } from 'vitest';
import { applyPending, type ViewState } from './optimistic';

const view: ViewState = {
	lists: [
		{ id: 1, kind: 'weekly', openCount: 1, shopId: 1 },
		{ id: 2, kind: 'bulk', openCount: 0, shopId: 2 }
	],
	entries: [
		{
			id: 10,
			listId: 1,
			itemId: 100,
			name: 'Tomaten',
			qty: [{ value: 6, unit: null }],
			status: 'open',
			notBought: null,
			order: { pos: 0.1, placed: true, gapBefore: false },
			expiry: null,
			datedBefore: null,
			categoryId: null,
			createdAt: '2026-11-30T08:00:00.000Z',
			lastAddedAt: '2026-11-30T08:00:00.000Z',
			addedBy: [],
			meals: [],
			mealIds: []
		}
	],
	catalog: [
		{ id: 100, name: 'Tomaten', aliases: [], freq: 1, lastAddedAt: null, usualQty: null },
		{ id: 101, name: 'Uien', aliases: ['onions'], freq: 0, lastAddedAt: null, usualQty: null }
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
		expect(v.entries[0].lastAddedAt > view.entries[0].lastAddedAt).toBe(true);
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

	it('marks ticked and not-bought entries in place, hides removed ones, applies amounts', () => {
		const ticked = applyPending(view, [{ id: 'm1-xxxxxx', type: 'tick', entryId: 10 }]);
		expect(ticked.entries[0].status).toBe('bought');
		expect(ticked.lists[0].openCount).toBe(0);
		const nb = applyPending(view, [
			{
				id: 'm1-xxxxxx',
				type: 'not_bought',
				entryId: 10,
				reason: 'sold_out',
				at: '2026-11-30T10:00:00.000Z'
			}
		]);
		expect(nb.entries[0]).toMatchObject({
			status: 'not_bought',
			notBought: { at: '2026-11-30T10:00:00.000Z', reason: 'sold_out' }
		});
		expect(nb.lists[0].openCount).toBe(1);
		expect(applyPending(view, [{ id: 'm1-xxxxxx', type: 'remove', entryId: 10 }]).entries).toEqual(
			[]
		);
		expect(
			applyPending(view, [
				{ id: 'm1-xxxxxx', type: 'set_qty', entryId: 10, qty: [{ value: 1, unit: 'kg' }] }
			]).entries[0].qty
		).toEqual([{ value: 1, unit: 'kg' }]);
	});

	it('shows a removal under "Recent verwijderd" and puts it back offline', () => {
		const base = { ...view, removed: [] };
		const removed = applyPending(base, [{ id: 'r1', type: 'remove', entryId: 10 }]);
		expect(removed.entries).toEqual([]);
		expect(removed.removed).toMatchObject([
			{ target: 'r1', listId: 1, itemId: 100, name: 'Tomaten', qty: [{ value: 6, unit: null }] }
		]);
		const back = applyPending(base, [
			{ id: 'r1', type: 'remove', entryId: 10 },
			{ id: 'u1', type: 'undo_remove', target: 'r1' }
		]);
		expect(back.removed).toEqual([]);
		expect(back.entries).toMatchObject([
			{ listId: 1, itemId: 100, name: 'Tomaten', pending: true, pendingAdd: 'u1' }
		]);
	});
});

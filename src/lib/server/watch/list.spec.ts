import { describe, expect, it } from 'vitest';
import type { EntryView, ListView } from '../../types';
import { watchList } from './list';

function entry(id: number, name: string, over: Partial<EntryView> = {}): EntryView {
	return {
		id,
		listId: 1,
		itemId: id,
		name,
		qty: [],
		status: 'open',
		expiry: null,
		datedBefore: null,
		notBought: null,
		order: { pos: 0.5, placed: true, gapBefore: false },
		createdAt: '2026-12-01T10:00:00.000Z',
		addedBy: [],
		meals: [],
		mealIds: [],
		categoryId: null,
		...over
	};
}

function view(entries: EntryView[], over: Partial<ListView> = {}): ListView {
	return {
		version: 42,
		lists: [
			{ id: 1, kind: 'weekly', openCount: entries.length, shopId: 10 },
			{ id: 2, kind: 'bulk', openCount: 3, shopId: 20 }
		],
		trips: [],
		shops: [
			{ id: 10, name: null, homeListId: 1 },
			{ id: 11, name: 'Delhaize Plus', homeListId: null },
			{ id: 20, name: null, homeListId: 2 }
		],
		entries,
		catalog: [],
		recipes: [],
		regulars: {},
		pendingCheck: null,
		categories: [],
		missingCategories: {},
		removed: [],
		...over
	};
}

describe('watch list', () => {
	it('lists one list in walking order, new products first', () => {
		const v = view([
			entry(1, 'Melk', { order: { pos: 0.8, placed: true, gapBefore: true } }),
			entry(2, 'Appels', { order: { pos: 0.1, placed: true, gapBefore: false } }),
			entry(3, 'Kokosmelk', { order: { pos: 0.5, placed: false, gapBefore: false } }),
			entry(4, 'Rijst', { listId: 2 })
		]);
		const w = watchList(v, 'weekly')!;
		expect(w.entries.map((e) => [e.name, e.unplaced, e.gapBefore])).toEqual([
			['Kokosmelk', true, false],
			['Appels', false, false],
			['Melk', false, true]
		]);
		expect(w.list).toEqual({ id: 1, kind: 'weekly', shop: null });
		expect(w.lists).toEqual([
			{ kind: 'weekly', open: 4 },
			{ kind: 'bulk', open: 3 }
		]);
		expect(w.version).toBe(42);
		expect(w.trip).toBeNull();
		expect(watchList(v, 'bulk')!.entries.map((e) => e.name)).toEqual(['Rijst']);
	});

	it('shows the trip, its shop, amounts and what was added during the trip', () => {
		const v = view(
			[
				entry(1, 'Gehakt', { qty: [{ value: 600, unit: 'g' }], status: 'bought' }),
				entry(2, 'Eieren', {
					qty: [{ value: 2, unit: null }],
					status: 'not_bought',
					notBought: { at: '2026-12-10T10:05:00.000Z', reason: 'sold_out' }
				}),
				entry(3, 'Koffie', { createdAt: '2026-12-10T10:10:00.000Z' }),
				// an old "niet gekocht" from an earlier trip doesn't make an open entry not bought
				entry(4, 'Brood', { notBought: { at: '2026-12-03T10:00:00.000Z', reason: 'too_pricey' } })
			],
			{ trips: [{ id: 7, listId: 1, shopId: 11, startedAt: '2026-12-10T10:00:00.000Z' }] }
		);
		const w = watchList(v, 'weekly')!;
		expect(w.trip).toEqual({ id: 7, startedAt: '2026-12-10T10:00:00.000Z' });
		expect(w.list.shop).toBe('Delhaize Plus');
		const byName = Object.fromEntries(w.entries.map((e) => [e.name, e]));
		expect(byName.Gehakt).toMatchObject({ amount: '600 g', status: 'bought', reason: null });
		expect(byName.Eieren).toMatchObject({
			amount: '×2',
			status: 'not_bought',
			reason: 'sold_out'
		});
		expect(byName.Koffie).toMatchObject({ amount: null, addedDuringTrip: true });
		expect(byName.Gehakt.addedDuringTrip).toBe(false);
		expect(byName.Brood).toMatchObject({ status: 'open', reason: null });
	});

	it('counts meals to check on the weekly list only', () => {
		const v = view([], {
			pendingCheck: { meals: [{ id: 1, title: 'Curry', addedBy: null }], items: 5 }
		});
		expect(watchList(v, 'weekly')!.mealsToCheck).toBe(1);
		expect(watchList(v, 'bulk')!.mealsToCheck).toBe(0);
	});

	it('has nothing for a list that does not exist', () => {
		expect(watchList(view([], { lists: [] }), 'weekly')).toBeNull();
	});
});

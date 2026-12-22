import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AddResult, Mutation } from '../../mutations';
import type { Qty } from '../../quantity';
import { migrateDb, openDb, type Db } from '../db/client';
import {
	entrySources,
	events,
	itemAliases,
	items,
	listEntries,
	lists,
	members
} from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation, MutationError } from './mutations';
import { getListView } from './queries';

let db: Db;
let weekly: number;
let bulk: number;
let n = 0;
const mid = () => `test-mutation-${++n}`;
const actor = { memberId: null };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
function run(m: DistributiveOmit<Mutation, 'id'>) {
	return applyMutation(db, actor, { id: mid(), ...m });
}
const addName = (name: string, qty: Qty = [], listId = weekly) =>
	run({ type: 'add', listId, item: { name }, qty }) as AddResult;
const open = () => getListView(db).entries;
const eventTypes = () =>
	db
		.select({ type: events.type })
		.from(events)
		.orderBy(events.id)
		.all()
		.map((e) => e.type);

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	const all = db.select().from(lists).all();
	weekly = all.find((l) => l.kind === 'weekly')!.id;
	bulk = all.find((l) => l.kind === 'bulk')!.id;
});

describe('add', () => {
	it('creates a new product and entry, capitalised', () => {
		const r = addName('graanrepen');
		expect(r).toMatchObject({ created: true, itemCreated: true });
		expect(open()).toMatchObject([{ name: 'Graanrepen', qty: [], listId: weekly }]);
		expect(eventTypes()).toEqual(['item_created', 'entry_added']);
	});

	it('reuses an existing product by normalized name', () => {
		const r = addName('ZOUT');
		expect(r.itemCreated).toBe(false);
		expect(open()[0].name).toBe('Zout');
	});

	it('reuses an existing product by alias', () => {
		const uien = addName('Uien').itemId;
		db.insert(itemAliases)
			.values({ itemId: uien, alias: 'onions', normalizedAlias: 'onions', source: 'user' })
			.run();
		run({ type: 'remove', entryId: open()[0].id });
		expect(addName('Onions').itemId).toBe(uien);
	});

	it('merges into the open entry: counts add up', () => {
		addName('tomaten', [{ value: 6, unit: null }]);
		const r = addName('Tomaten', [{ value: 2, unit: null }]);
		expect(r.created).toBe(false);
		expect(open()).toHaveLength(1);
		expect(open()[0].qty).toEqual([{ value: 8, unit: null }]);
	});

	it('merges different units side by side and keeps unspecified as no change', () => {
		addName('kip', [{ value: 600, unit: 'g' }]);
		addName('kip', [{ value: 1, unit: 'pak' }]);
		addName('kip');
		expect(open()[0].qty).toEqual([
			{ value: 600, unit: 'g' },
			{ value: 1, unit: 'pak' }
		]);
	});

	it('counts adding more as last added, and goes back when that is undone', () => {
		const first = addName('zout');
		const old = '2026-01-01T08:00:00.000Z';
		db.update(listEntries).set({ createdAt: old }).run();
		db.update(entrySources).set({ addedAt: old }).run();
		expect(open()[0].lastAddedAt).toBe(old);
		const again = mid();
		applyMutation(db, actor, {
			id: again,
			type: 'add',
			listId: weekly,
			item: { id: first.itemId },
			qty: []
		});
		expect(open()[0]).toMatchObject({ createdAt: old });
		expect(open()[0].lastAddedAt > old).toBe(true);
		run({ type: 'undo_add', target: again });
		expect(open()[0].lastAddedAt).toBe(old);
	});

	it('keeps separate entries per list', () => {
		addName('wc-papier', [], weekly);
		addName('wc-papier', [], bulk);
		expect(open()).toHaveLength(2);
		expect(getListView(db).lists.map((l) => l.openCount)).toEqual([1, 1]);
	});

	it('records who added it, once per person', () => {
		const lies = db.insert(members).values({ name: 'Lies' }).returning().get().id;
		const tom = db.insert(members).values({ name: 'Tom' }).returning().get().id;
		applyMutation(
			db,
			{ memberId: lies },
			{ id: mid(), type: 'add', listId: weekly, item: { name: 'Zout' }, qty: [] }
		);
		applyMutation(
			db,
			{ memberId: tom },
			{ id: mid(), type: 'add', listId: weekly, item: { name: 'Zout' }, qty: [] }
		);
		applyMutation(
			db,
			{ memberId: lies },
			{ id: mid(), type: 'add', listId: weekly, item: { name: 'Zout' }, qty: [] }
		);
		expect(open()[0].addedBy).toEqual(['Lies', 'Tom']);
		expect(db.select().from(entrySources).all()).toHaveLength(3);
	});

	it('rejects unknown lists and products', () => {
		expect(() => run({ type: 'add', listId: 999, item: { name: 'x' }, qty: [] })).toThrow(
			MutationError
		);
		expect(() => run({ type: 'add', listId: weekly, item: { id: 999 }, qty: [] })).toThrow(
			MutationError
		);
	});

	it('rolls back everything when a mutation fails', () => {
		const before = eventTypes().length;
		expect(() => run({ type: 'set_qty', entryId: 12345, qty: [] })).toThrow(MutationError);
		expect(eventTypes()).toHaveLength(before);
	});
});

describe('idempotency', () => {
	it('applies a replayed mutation only once and returns the same result', () => {
		const m: Mutation = {
			id: 'replayed-mutation',
			type: 'add',
			listId: weekly,
			item: { name: 'Melk' },
			qty: [{ value: 1, unit: null }]
		};
		const first = applyMutation(db, actor, m);
		const second = applyMutation(db, actor, m);
		expect(second).toEqual(first);
		expect(open()[0].qty).toEqual([{ value: 1, unit: null }]);
		expect(eventTypes().filter((t) => t === 'entry_added')).toHaveLength(1);
	});
});

describe('undo_add', () => {
	it('removes a newly created entry and archives a product created by the add', () => {
		const id = mid();
		applyMutation(db, actor, {
			id,
			type: 'add',
			listId: weekly,
			item: { name: 'tomaaten' },
			qty: []
		});
		run({ type: 'undo_add', target: id });
		expect(open()).toEqual([]);
		const item = db.select().from(items).where(eq(items.normalizedName, 'tomaaten')).get();
		expect(item?.archivedAt).not.toBeNull();
		expect(getListView(db).catalog.some((c) => c.name === 'Tomaaten')).toBe(false);
	});

	it('restores the previous amount after a merge and drops the added source', () => {
		addName('tomaten', [{ value: 6, unit: null }]);
		const id = mid();
		applyMutation(db, actor, {
			id,
			type: 'add',
			listId: weekly,
			item: { name: 'tomaten' },
			qty: [{ value: 2, unit: null }]
		});
		run({ type: 'undo_add', target: id });
		expect(open()[0].qty).toEqual([{ value: 6, unit: null }]);
		expect(db.select().from(entrySources).all()).toHaveLength(1);
	});

	it('keeps existing products when undoing', () => {
		const id = mid();
		applyMutation(db, actor, { id, type: 'add', listId: weekly, item: { name: 'Zout' }, qty: [] });
		run({ type: 'undo_add', target: id });
		expect(db.select().from(items).where(eq(items.name, 'Zout')).get()?.archivedAt).toBeNull();
	});

	it('does nothing when the entry was ticked meanwhile', () => {
		const id = mid();
		const r = applyMutation(db, actor, {
			id,
			type: 'add',
			listId: weekly,
			item: { name: 'Zout' },
			qty: []
		}) as AddResult;
		run({ type: 'tick', entryId: r.entryId });
		run({ type: 'undo_add', target: id });
		expect(db.select().from(listEntries).where(eq(listEntries.id, r.entryId)).get()?.status).toBe(
			'bought'
		);
	});

	it('404s for an unknown target', () => {
		expect(() => run({ type: 'undo_add', target: 'does-not-exist' })).toThrow(/nothing to undo/);
	});
});

describe('undo_remove', () => {
	const lies = () =>
		db.insert(members).values({ name: 'Lies' }).returning({ id: members.id }).get().id;

	it('puts the entry back under the member who added it, not the one undoing', () => {
		const liesId = lies();
		const added = applyMutation(
			db,
			{ memberId: liesId },
			{
				id: mid(),
				type: 'add',
				listId: weekly,
				item: { name: 'melk' },
				qty: [{ value: 2, unit: 'l' }]
			}
		) as AddResult;
		const removal = mid();
		applyMutation(db, actor, { id: removal, type: 'remove', entryId: added.entryId });
		const r = run({ type: 'undo_remove', target: removal });
		expect(r).toEqual({ entryId: added.entryId });
		expect(open()).toMatchObject([
			{ id: added.entryId, name: 'Melk', qty: [{ value: 2, unit: 'l' }], addedBy: ['Lies'] }
		]);
		expect(eventTypes().filter((t) => t === 'entry_added')).toHaveLength(1);
		expect(eventTypes()).toContain('entry_restored');
	});

	it('keeps a bought entry bought', () => {
		const { entryId } = addName('melk');
		run({ type: 'tick', entryId });
		const removal = mid();
		applyMutation(db, actor, { id: removal, type: 'remove', entryId });
		run({ type: 'undo_remove', target: removal });
		expect(db.select().from(listEntries).where(eq(listEntries.id, entryId)).get()?.status).toBe(
			'bought'
		);
	});

	it('folds into an entry added again meanwhile, keeping both adders', () => {
		const liesId = lies();
		const first = applyMutation(
			db,
			{ memberId: liesId },
			{
				id: mid(),
				type: 'add',
				listId: weekly,
				item: { name: 'melk' },
				qty: [{ value: 1, unit: null }]
			}
		) as AddResult;
		const removal = mid();
		applyMutation(db, actor, { id: removal, type: 'remove', entryId: first.entryId });
		addName('melk', [{ value: 2, unit: null }]);
		run({ type: 'undo_remove', target: removal });
		expect(open()).toHaveLength(1);
		expect(open()[0].qty).toEqual([{ value: 3, unit: null }]);
		expect(open()[0].addedBy).toContain('Lies');
	});

	it('puts back only once (toast and "Recent verwijderd" both offer it)', () => {
		const { entryId } = addName('melk', [{ value: 1, unit: null }]);
		const removal = mid();
		applyMutation(db, actor, { id: removal, type: 'remove', entryId });
		run({ type: 'undo_remove', target: removal });
		run({ type: 'undo_remove', target: removal });
		expect(open()).toMatchObject([{ qty: [{ value: 1, unit: null }] }]);
		expect(db.select().from(entrySources).all()).toHaveLength(1);
	});

	it('lists recent removals until they are put back or added again', () => {
		const melk = addName('melk', [{ value: 1, unit: 'l' }]);
		const brood = addName('brood');
		const kaas = addName('kaas');
		const removal = mid();
		applyMutation(db, actor, { id: removal, type: 'remove', entryId: melk.entryId });
		run({ type: 'remove', entryId: brood.entryId });
		run({ type: 'tick', entryId: kaas.entryId });
		run({ type: 'remove', entryId: kaas.entryId });
		expect(getListView(db).removed).toMatchObject([
			{ name: 'Brood', listId: weekly },
			{ name: 'Melk', qty: [{ value: 1, unit: 'l' }], target: removal }
		]);
		run({ type: 'undo_remove', target: removal });
		addName('brood');
		expect(getListView(db).removed).toEqual([]);
	});

	it('forgets removals after a day', () => {
		const { entryId } = addName('melk');
		run({ type: 'remove', entryId });
		const later = new Date(Date.now() + 25 * 3_600_000);
		expect(getListView(db, later).removed).toEqual([]);
	});

	it('404s for an unknown target', () => {
		expect(() => run({ type: 'undo_remove', target: 'does-not-exist' })).toThrow(/nothing to undo/);
	});
});

describe('set_qty, remove, tick, untick', () => {
	it('changes the amount', () => {
		const { entryId } = addName('melk');
		run({ type: 'set_qty', entryId, qty: [{ value: 2, unit: 'l' }] });
		expect(open()[0].qty).toEqual([{ value: 2, unit: 'l' }]);
		expect(eventTypes()).toContain('entry_qty_changed');
	});

	it('removes an entry; removing again is fine', () => {
		const { entryId } = addName('melk');
		run({ type: 'remove', entryId });
		run({ type: 'remove', entryId });
		expect(open()).toEqual([]);
		expect(eventTypes().filter((t) => t === 'entry_removed')).toHaveLength(1);
	});

	it('ticks off and back on', () => {
		const { entryId } = addName('melk');
		run({ type: 'tick', entryId });
		expect(open()).toEqual([]);
		run({ type: 'untick', entryId });
		expect(open()).toHaveLength(1);
		expect(
			eventTypes()
				.filter((t) => t.startsWith('entry_'))
				.slice(-2)
		).toEqual(['entry_ticked', 'entry_unticked']);
	});

	it('folds an unticked entry into one re-added meanwhile', () => {
		const first = addName('melk', [{ value: 1, unit: null }]);
		run({ type: 'tick', entryId: first.entryId });
		const second = addName('melk', [{ value: 2, unit: null }]);
		expect(second.created).toBe(true);
		run({ type: 'untick', entryId: first.entryId });
		expect(open()).toHaveLength(1);
		expect(open()[0]).toMatchObject({ id: second.entryId, qty: [{ value: 3, unit: null }] });
	});
});

describe('search picks and alias learning', () => {
	const pickTomaten = (query: string, kind: 'typo' | 'suggested' = 'typo') => {
		const tomaten = db.select().from(items).where(eq(items.normalizedName, 'tomaten')).get()!;
		const r = run({
			type: 'add',
			listId: weekly,
			item: { id: tomaten.id },
			qty: [],
			search: { query, kind }
		}) as AddResult;
		return r;
	};

	beforeEach(() => {
		addName('Tomaten');
	});

	it('logs search_pick events', () => {
		pickTomaten('tomaaten');
		const pick = db.select().from(events).where(eq(events.type, 'search_pick')).get();
		expect(pick?.payload).toEqual({ query: 'tomaaten', itemId: pick?.itemId, kind: 'typo' });
	});

	it('turns a query picked twice into an alias', () => {
		pickTomaten('tomaaten');
		expect(db.select().from(itemAliases).all()).toEqual([]);
		pickTomaten('Tomaaten');
		expect(
			db.select({ alias: itemAliases.alias, source: itemAliases.source }).from(itemAliases).all()
		).toEqual([{ alias: 'tomaaten', source: 'search' }]);
		expect(getListView(db).catalog.find((c) => c.name === 'Tomaten')?.aliases).toEqual([
			'tomaaten'
		]);
	});

	it('learns after one "Bedoel je" confirmation', () => {
		pickTomaten('tomatos', 'suggested');
		expect(db.select().from(itemAliases).all()).toHaveLength(1);
	});
});

describe('getListView', () => {
	it('reports frequency and last-added time for search ranking', () => {
		addName('melk');
		const { entryId } = addName('melk');
		run({ type: 'tick', entryId });
		addName('melk');
		const melk = getListView(db).catalog.find((c) => c.name === 'Melk')!;
		expect(melk.freq).toBe(3);
		expect(melk.lastAddedAt).not.toBeNull();
		expect(getListView(db).catalog.find((c) => c.name === 'Zout')).toMatchObject({
			freq: 0,
			lastAddedAt: null
		});
	});

	it('only counts additions within the frequency window', () => {
		addName('melk');
		const later = new Date(Date.now() + 60 * 86_400_000);
		expect(getListView(db, later).catalog.find((c) => c.name === 'Melk')?.freq).toBe(0);
	});
});

describe('regulars', () => {
	it('suggests products bought in most recent weeks that are not on the list', () => {
		const brood = addName('Brood').itemId;
		const kaas = addName('Kaas').itemId;
		for (const e of open()) run({ type: 'remove', entryId: e.id });
		const weeksAgo = (w: number) => new Date(Date.now() - (w * 7 + 1) * 86_400_000).toISOString();
		for (const w of [0, 1, 2, 3, 4]) {
			db.insert(events)
				.values({ type: 'entry_ticked', listId: weekly, itemId: brood, at: weeksAgo(w) })
				.run();
		}
		db.insert(events)
			.values({ type: 'entry_ticked', listId: weekly, itemId: kaas, at: weeksAgo(0) })
			.run();

		const regulars = () => getListView(db).regulars;
		expect(regulars()[weekly]).toEqual([{ id: brood, name: 'Brood' }]);
		expect(regulars()[bulk]).toEqual([]);

		addName('brood');
		expect(regulars()[weekly]).toEqual([]);
	});
});

describe('usual amount in the catalog', () => {
	it('is learned from purchases', () => {
		for (const value of [2, 2, 1]) {
			const { entryId } = addName('Melk', [{ value, unit: null }]);
			run({ type: 'tick', entryId });
		}
		expect(getListView(db).catalog.find((c) => c.name === 'Melk')?.usualQty).toEqual([
			{ value: 2, unit: null }
		]);
		expect(getListView(db).catalog.find((c) => c.name === 'Zout')?.usualQty).toBeNull();
	});
});

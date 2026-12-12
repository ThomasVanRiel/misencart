import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AddResult, Mutation, MutationResult } from '../../mutations';
import { saveCard } from '../cards/cards';
import { migrateDb, openDb, type Db } from '../db/client';
import { events, itemStats, items, lists, trips } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation, MutationError } from '../list/mutations';
import { getListView } from '../list/queries';
import { recomputeOrder } from '../list/trips';
import { shopsFor } from './shops';

let db: Db;
let weekly: number;
let bulk: number;
let n = 0;
const actor = { memberId: null };
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const run = (m: DistributiveOmit<Mutation, 'id'>): MutationResult =>
	applyMutation(db, actor, { id: `shop-test-${++n}`, ...m });

const TEN = [
	'Appels',
	'Bananen',
	'Uien',
	'Wortels',
	'Brood',
	'Kaas',
	'Kip',
	'Melk',
	'Yoghurt',
	'Ijs'
];

/** Shop the whole list in this order, two minutes a tick; returns end_trip's result. */
function shop(listId: number, names: string[], opts: { before?: () => void } = {}) {
	const ids = names.map(
		(name) => (run({ type: 'add', listId, item: { name }, qty: [] }) as AddResult).entryId
	);
	const tripId = (run({ type: 'start_trip', listId }) as { tripId: number }).tripId;
	opts.before?.();
	// device times within the last hour (older ones are clamped as implausible)
	const base = Date.now() - 50 * 60_000;
	ids.forEach((entryId, i) =>
		run({ type: 'tick', entryId, tripId, at: new Date(base + i * 2 * 60_000).toISOString() })
	);
	return {
		tripId,
		result: run({ type: 'end_trip', tripId }) as { learned: boolean; suggestShop?: number }
	};
}

const listShop = (listId: number) =>
	db.select().from(lists).where(eq(lists.id, listId)).get()!.shopId!;
const itemId = (name: string) => db.select().from(items).where(eq(items.name, name)).get()!.id;
/** product names in the walking order learned for a shop */
const orderOf = (shopId: number) =>
	db
		.select({ name: items.name, pos: itemStats.orderPos })
		.from(itemStats)
		.innerJoin(items, eq(items.id, itemStats.itemId))
		.where(eq(itemStats.shopId, shopId))
		.all()
		.sort((a, b) => a.pos - b.pos)
		.map((r) => r.name);
/** the list as shop mode orders it */
const shownOrder = (listId: number) =>
	getListView(db)
		.entries.filter((e) => e.listId === listId)
		.sort((a, b) => a.order.pos - b.order.pos)
		.map((e) => e.name);
const createShop = (listId: number, name: string, currentName?: string) =>
	(run({ type: 'create_shop', listId, name, currentName }) as { shopId: number }).shopId;
const statsSnapshot = () =>
	db
		.select()
		.from(itemStats)
		.all()
		.map((s) => ({ ...s, updatedAt: '' }))
		.sort((a, b) => a.shopId - b.shopId || a.itemId - b.itemId);

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	weekly = db.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
	bulk = db.select().from(lists).where(eq(lists.kind, 'bulk')).get()!.id;
});

describe('shops', () => {
	it('starts each list in its own unnamed shop, offered only there', () => {
		const view = getListView(db);
		expect(view.shops).toHaveLength(2);
		expect(view.shops.every((s) => s.name === null)).toBe(true);
		expect(shopsFor(db, weekly).map((s) => s.id)).toEqual([listShop(weekly)]);
		expect(shopsFor(db, bulk).map((s) => s.id)).toEqual([listShop(bulk)]);
		expect(listShop(weekly)).not.toBe(listShop(bulk));
	});

	it('shares named shops between both lists; a list’s unnamed shop stays its own', () => {
		const usual = listShop(weekly);
		const delhaize = createShop(weekly, 'Delhaize');
		expect(shopsFor(db, bulk).map((s) => s.id)).toContain(delhaize);
		expect(() => run({ type: 'set_shop', listId: bulk, shopId: usual })).toThrow(MutationError);
		run({ type: 'set_shop', listId: bulk, shopId: delhaize });
		expect(listShop(bulk)).toBe(delhaize);
	});

	it('names the shop being left, and reuses a shop by the same name', () => {
		const usual = listShop(weekly);
		const delhaize = createShop(weekly, 'Delhaize', 'Colruyt');
		expect(shopsFor(db, weekly).map((s) => s.name)).toEqual(['Colruyt', 'Delhaize']);
		expect(createShop(weekly, '  delhaize ')).toBe(delhaize);
		expect(createShop(weekly, 'Colruyt')).toBe(usual);
		expect(db.select().from(events).where(eq(events.type, 'shop_created')).all()).toHaveLength(1);
	});

	it('refuses a name another shop has', () => {
		createShop(weekly, 'Delhaize', 'Colruyt');
		const usual = shopsFor(db, weekly).find((s) => s.name === 'Colruyt')!;
		expect(() => run({ type: 'rename_shop', shopId: usual.id, name: 'DELHAIZE' })).toThrow(
			MutationError
		);
		run({ type: 'rename_shop', shopId: usual.id, name: 'Colruyt Gent' });
		expect(shopsFor(db, weekly).map((s) => s.name)).toContain('Colruyt Gent');
	});

	it('learns a walking order per shop', () => {
		const usual = listShop(weekly);
		shop(weekly, TEN);
		const delhaize = createShop(weekly, 'Delhaize');
		const reversed = [...TEN].reverse();
		shop(weekly, reversed);
		expect(orderOf(usual)).toEqual(TEN);
		expect(orderOf(delhaize)).toEqual(reversed);

		// the list shows the order of the shop it's in
		for (const name of TEN) run({ type: 'add', listId: weekly, item: { name }, qty: [] });
		expect(shownOrder(weekly)).toEqual(reversed);
		run({ type: 'set_shop', listId: weekly, shopId: usual });
		expect(shownOrder(weekly)).toEqual(TEN);
	});

	it('moves an open trip along when switching mid-trip; its ticks teach the new shop', () => {
		const usual = listShop(weekly);
		let delhaize = 0;
		const { tripId } = shop(weekly, TEN.slice(0, 5), {
			before: () => (delhaize = createShop(weekly, 'Delhaize'))
		});
		expect(db.select().from(trips).where(eq(trips.id, tripId)).get()!.shopId).toBe(delhaize);
		expect(orderOf(delhaize)).toEqual(TEN.slice(0, 5));
		expect(orderOf(usual)).toEqual([]);
	});

	it('borrows positions from the list’s other shop for a new shop; brand-new products stay unplaced', () => {
		shop(weekly, TEN);
		createShop(weekly, 'Delhaize');
		for (const name of [...TEN, 'Saffraan'])
			run({ type: 'add', listId: weekly, item: { name }, qty: [] });
		const entries = getListView(db).entries.filter((e) => e.listId === weekly);
		expect(entries.filter((e) => !e.order.placed).map((e) => e.name)).toEqual(['Saffraan']);
		expect(shownOrder(weekly).filter((n) => n !== 'Saffraan')).toEqual(TEN);
		// borrowed positions draw no separators: those come from this shop's own trips
		expect(entries.some((e) => e.order.gapBefore)).toBe(false);
	});

	it('does not borrow from a shop the list was never shopped in', () => {
		// bulk's own shop knows these; weekly was never shopped there
		shop(bulk, TEN);
		for (const name of TEN) run({ type: 'add', listId: weekly, item: { name }, qty: [] });
		const entries = getListView(db).entries.filter((e) => e.listId === weekly);
		expect(entries.every((e) => !e.order.placed)).toBe(true);
	});

	it('asks "Was je in …?" when the walk fits another shop much better, and moves the trip', () => {
		const usual = listShop(weekly);
		shop(weekly, TEN);
		shop(weekly, TEN);
		const delhaize = createShop(weekly, 'Delhaize');
		const reversed = [...TEN].reverse();
		shop(weekly, reversed);
		run({ type: 'set_shop', listId: weekly, shopId: usual });
		const before = statsSnapshot();

		// forgot to switch: in Delhaize, but the app thinks the usual shop
		const { tripId, result } = shop(weekly, reversed);
		expect(result).toEqual({ learned: true, suggestShop: delhaize });
		// learned into the usual shop for now, pulling its positions towards the reverse
		expect(statsSnapshot().filter((s) => s.shopId === usual)).not.toEqual(
			before.filter((s) => s.shopId === usual)
		);

		run({ type: 'set_trip_shop', tripId, shopId: delhaize });
		expect(db.select().from(trips).where(eq(trips.id, tripId)).get()!.shopId).toBe(delhaize);
		expect(listShop(weekly)).toBe(delhaize);
		// the usual shop's order is as if the trip never happened there
		expect(statsSnapshot().filter((s) => s.shopId === usual)).toEqual(
			before.filter((s) => s.shopId === usual)
		);
		expect(orderOf(delhaize)).toEqual(reversed);
		expect(db.select().from(events).where(eq(events.type, 'trip_shop_set')).all()).toHaveLength(1);
	});

	it('does not ask when the walk fits the chosen shop', () => {
		shop(weekly, TEN);
		createShop(weekly, 'Delhaize');
		shop(weekly, [...TEN].reverse());
		expect(shop(weekly, [...TEN].reverse()).result).toEqual({ learned: true });
	});

	it('recompute gives the same walking order as live learning, nudges included', () => {
		shop(weekly, TEN);
		const delhaize = createShop(weekly, 'Delhaize');
		shop(weekly, [...TEN].reverse());
		run({ type: 'nudge_order', itemId: itemId('Kaas'), listId: weekly, direction: -1 });
		// the bulk list in the same, shared shop
		run({ type: 'set_shop', listId: bulk, shopId: delhaize });
		shop(bulk, TEN.slice(0, 4));
		const live = statsSnapshot();
		recomputeOrder(db);
		expect(statsSnapshot()).toEqual(live);
	});

	it('keeps the walking order in every shop when products are merged', () => {
		shop(weekly, TEN);
		const delhaize = createShop(weekly, 'Delhaize');
		shop(weekly, [...TEN].reverse());
		run({ type: 'add', listId: weekly, item: { name: 'Mlek' }, qty: [] });
		run({ type: 'merge_items', fromId: itemId('Mlek'), intoId: itemId('Melk') });
		expect(orderOf(delhaize)).toContain('Melk');
		expect(orderOf(listShop(bulk))).toEqual([]);
	});

	it('links a loyalty card to a shop', () => {
		const delhaize = createShop(weekly, 'Delhaize');
		saveCard(db, actor, { name: 'Delhaize', code: '123', format: 'code128', shopId: delhaize });
		expect(() =>
			saveCard(db, actor, { name: 'X', code: '1', format: 'code128', shopId: 999 })
		).toThrow(MutationError);
	});
});

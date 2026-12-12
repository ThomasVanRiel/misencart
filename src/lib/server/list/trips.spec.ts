import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AddResult, Mutation } from '../../mutations';
import { migrateDb, openDb, type Db } from '../db/client';
import { itemStats, listEntries, lists, trips } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation, clientTime } from './mutations';
import { getListView } from './queries';
import { recomputeOrder } from './trips';

let db: Db;
let weekly: number;
let n = 0;
const actor = { memberId: null };
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const run = (m: DistributiveOmit<Mutation, 'id'>) =>
	applyMutation(db, actor, { id: `trip-test-${++n}`, ...m });
const add = (name: string) =>
	(run({ type: 'add', listId: weekly, item: { name }, qty: [] }) as AddResult).entryId;
const start = () => (run({ type: 'start_trip', listId: weekly }) as { tripId: number }).tripId;
const end = (tripId: number) => run({ type: 'end_trip', tripId }) as { learned: boolean };

/** Shop: tick entries one by one, `minutes` apart, starting at a fixed base time. */
function walk(tripId: number, entryIds: number[], minutes = 2, base = Date.now() - 60 * 60_000) {
	entryIds.forEach((entryId, i) =>
		run({ type: 'tick', entryId, tripId, at: new Date(base + i * minutes * 60_000).toISOString() })
	);
}

const view = () => getListView(db);
const shopOf = (listId: number) =>
	db.select().from(lists).where(eq(lists.id, listId)).get()!.shopId!;
const entry = (name: string) => view().entries.find((e) => e.name === name)!;

beforeEach(() => {
	db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	weekly = db.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
});

describe('trips', () => {
	it('joins the trip already open on the list', () => {
		const a = start();
		expect(start()).toBe(a);
		expect(view().trips).toEqual([expect.objectContaining({ id: a, listId: weekly })]);
	});

	it('keeps ticked entries visible during the trip and drops them after', () => {
		const melk = add('Melk');
		const trip = start();
		run({ type: 'tick', entryId: melk, tripId: trip });
		expect(entry('Melk').status).toBe('bought');
		expect(view().lists.find((l) => l.id === weekly)?.openCount).toBe(0);
		end(trip);
		expect(view().entries).toEqual([]);
		expect(view().trips).toEqual([]);
	});

	it('puts not-bought items back on the list with their reason', () => {
		const kokos = add('Kokosmelk');
		const trip = start();
		run({ type: 'not_bought', entryId: kokos, reason: null, tripId: trip });
		run({ type: 'not_bought', entryId: kokos, reason: 'too_pricey', tripId: trip });
		expect(entry('Kokosmelk')).toMatchObject({
			status: 'not_bought',
			notBought: { reason: 'too_pricey' }
		});
		end(trip);
		expect(entry('Kokosmelk')).toMatchObject({
			status: 'open',
			notBought: { reason: 'too_pricey' }
		});
	});

	it('undoes a "niet gekocht"', () => {
		const kokos = add('Kokosmelk');
		const trip = start();
		run({ type: 'not_bought', entryId: kokos, reason: 'sold_out', tripId: trip });
		run({ type: 'untick', entryId: kokos, tripId: trip });
		expect(entry('Kokosmelk')).toMatchObject({ status: 'open', notBought: null });
	});

	it('merges a not-bought entry into one re-added during the trip', () => {
		const first = add('Brood');
		const trip = start();
		run({ type: 'not_bought', entryId: first, reason: 'sold_out', tripId: trip });
		add('Brood'); // someone adds it again meanwhile
		end(trip);
		expect(view().entries.filter((e) => e.name === 'Brood')).toHaveLength(1);
	});

	it('learns the walking order from a trip', () => {
		const ids = ['Bananen', 'Uien', 'Kip', 'Melk'].map(add);
		const trip = start();
		walk(trip, ids);
		expect(end(trip)).toEqual({ learned: true });

		const orders = Object.fromEntries(view().entries.map((e) => [e.name, e.order]));
		expect(orders).toEqual({}); // all bought, nothing left on the list
		['Bananen', 'Uien', 'Kip', 'Melk'].forEach(add);
		const sorted = [...view().entries].sort((a, b) => a.order.pos - b.order.pos).map((e) => e.name);
		expect(sorted).toEqual(['Bananen', 'Uien', 'Kip', 'Melk']);
		expect(view().entries.every((e) => e.order.placed)).toBe(true);
	});

	it('a bulk-store trip does not change the weekly walking order', () => {
		const bulk = db.select().from(lists).where(eq(lists.kind, 'bulk')).get()!.id;
		const names = ['Bananen', 'Uien', 'Kip', 'Melk'];
		const weeklyTrip = start();
		walk(weeklyTrip, names.map(add));
		end(weeklyTrip);
		const weeklyOrder = () =>
			db
				.select()
				.from(itemStats)
				.where(eq(itemStats.shopId, shopOf(weekly)))
				.all()
				.map((s) => [s.itemId, s.orderPos]);
		const before = weeklyOrder();

		// the bulk store: same products, opposite order
		const bulkIds = [...names]
			.reverse()
			.map(
				(name) => (run({ type: 'add', listId: bulk, item: { name }, qty: [] }) as AddResult).entryId
			);
		const bulkTrip = (run({ type: 'start_trip', listId: bulk }) as { tripId: number }).tripId;
		walk(bulkTrip, bulkIds);
		expect(end(bulkTrip)).toEqual({ learned: true });

		expect(weeklyOrder()).toEqual(before);
		const bulkStats = db
			.select()
			.from(itemStats)
			.where(eq(itemStats.shopId, shopOf(bulk)))
			.all();
		expect(bulkStats).toHaveLength(4);
	});

	it('does not learn from batch-ticked trips', () => {
		const ids = ['Bananen', 'Uien', 'Kip'].map(add);
		const trip = start();
		walk(trip, ids, 0.1); // all within seconds: ticked at the checkout
		expect(end(trip)).toEqual({ learned: false });
		expect(db.select().from(itemStats).all()).toEqual([]);
		expect(db.select().from(trips).get()?.discarded).toBe(true);
	});

	it('ignores ticks that were undone', () => {
		const ids = ['Bananen', 'Uien', 'Kip', 'Melk'].map(add);
		const trip = start();
		walk(trip, ids);
		run({ type: 'untick', entryId: ids[3], tripId: trip });
		end(trip);
		expect(
			db
				.select()
				.from(itemStats)
				.all()
				.map((s) => s.itemId)
		).toHaveLength(3);
		expect(entry('Melk').status).toBe('open');
	});

	it('ends a trip after an hour without ticks', () => {
		const melk = add('Melk');
		const trip = start();
		run({ type: 'tick', entryId: melk, tripId: trip });
		const later = new Date(Date.now() + 61 * 60_000);
		expect(getListView(db, later).trips).toEqual([]);
		expect(db.select().from(trips).get()?.endedAt).not.toBeNull();
	});

	it('does not attach ticks to an ended trip', () => {
		const melk = add('Melk');
		const trip = start();
		end(trip);
		run({ type: 'tick', entryId: melk, tripId: trip });
		expect(db.select().from(listEntries).get()?.status).toBe('bought');
	});

	it('recompute rebuilds the same walking order', () => {
		for (let round = 0; round < 3; round++) {
			const ids = ['Bananen', 'Uien', 'Kip', 'Melk', round === 2 ? 'Zout' : 'Brood'].map(add);
			const trip = start();
			walk(trip, round === 1 ? [...ids].reverse() : ids, 2, Date.now() - (5 - round) * 60 * 60_000);
			end(trip);
		}
		const snapshot = () =>
			db
				.select()
				.from(itemStats)
				.orderBy(itemStats.itemId)
				.all()
				.map((s) => ({ ...s, updatedAt: '' }));
		const incremental = snapshot();
		expect(recomputeOrder(db)).toEqual({ trips: 3, used: 3 });
		expect(snapshot()).toEqual(incremental);
	});
});

describe('clientTime', () => {
	const now = Date.parse('2026-11-30T12:00:00Z');
	it('accepts recent device times', () => {
		expect(clientTime('2026-11-30T11:30:00.000Z', now)).toBe('2026-11-30T11:30:00.000Z');
	});
	it('replaces missing, garbage, future or very old times with now', () => {
		const iso = new Date(now).toISOString();
		expect(clientTime(undefined, now)).toBe(iso);
		expect(clientTime('nonsense', now)).toBe(iso);
		expect(clientTime('2026-11-30T13:00:00Z', now)).toBe(iso);
		expect(clientTime('2026-11-20T12:00:00Z', now)).toBe(iso);
	});
});

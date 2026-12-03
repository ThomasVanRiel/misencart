/**
 * Shops (DATA_MODEL.md "Which shop"): each has its own walking order, shared by both lists.
 * A family that shops in one place never names a shop; each list then keeps its own unnamed one.
 */
import { and, eq, gt, isNotNull, isNull, or } from 'drizzle-orm';
import { normalizeName } from '../../normalize';
import type { ShopSummary } from '../../types';
import type { Db } from '../db/client';
import { lists, shops, trips } from '../db/schema';
import { logEvent, MutationError, type Actor, type Tx } from '../list/mutations';
import { recomputeOrderTx } from '../list/trips';

type Reader = Db | Tx;

/** Every shop still in use, for the client to offer per list (see `shopOptions`). */
export function listShops(db: Reader): ShopSummary[] {
	return db
		.select({ id: shops.id, name: shops.name, homeListId: shops.homeListId })
		.from(shops)
		.where(isNull(shops.archivedAt))
		.orderBy(shops.id)
		.all();
}

/** The shops a list can be in: every named shop, and the list's own unnamed one. */
export function shopsFor(db: Reader, listId: number): ShopSummary[] {
	return db
		.select({ id: shops.id, name: shops.name, homeListId: shops.homeListId })
		.from(shops)
		.where(and(isNull(shops.archivedAt), or(isNotNull(shops.name), eq(shops.homeListId, listId))))
		.orderBy(shops.id)
		.all();
}

/** The list's current shop (the one its next trip starts in); creates its unnamed one if needed. */
export function listShopId(tx: Tx, listId: number): number {
	const list = tx.select().from(lists).where(eq(lists.id, listId)).get();
	if (!list) throw new MutationError(404, 'list not found');
	if (list.shopId) return list.shopId;
	const id =
		tx
			.select({ id: shops.id })
			.from(shops)
			.where(and(eq(shops.homeListId, listId), isNull(shops.name)))
			.get()?.id ??
		tx.insert(shops).values({ homeListId: listId }).returning({ id: shops.id }).get().id;
	tx.update(lists).set({ shopId: id }).where(eq(lists.id, listId)).run();
	return id;
}

/** The shop of a list, for reads: no writes, null only on a database that was never seeded. */
export function currentShopId(db: Reader, listId: number): number | null {
	return (
		db.select({ shopId: lists.shopId }).from(lists).where(eq(lists.id, listId)).get()?.shopId ??
		null
	);
}

function cleanName(name: string): string {
	return name.trim().replace(/\s+/g, ' ');
}

function namedShop(tx: Tx, name: string) {
	const wanted = normalizeName(name);
	return tx
		.select()
		.from(shops)
		.where(and(isNull(shops.archivedAt), isNotNull(shops.name)))
		.all()
		.find((s) => normalizeName(s.name!) === wanted);
}

function offeredOn(tx: Tx, shopId: number, listId: number) {
	const shop = shopsFor(tx, listId).find((s) => s.id === shopId);
	if (!shop) throw new MutationError(404, 'shop not found');
	return shop;
}

/**
 * "Andere winkel": the list (and its open trip) moves to a shop by this name, made if new. The
 * shop left behind gets `currentName` if it had none. Returns the shop's id.
 */
export function createShop(
	tx: Tx,
	actor: Actor,
	m: { listId: number; name: string; currentName?: string }
): number {
	const current = listShopId(tx, m.listId);
	if (m.currentName) {
		const left = tx.select().from(shops).where(eq(shops.id, current)).get()!;
		if (!left.name && !namedShop(tx, m.currentName)) renameShop(tx, actor, current, m.currentName);
	}
	const name = cleanName(m.name);
	let id = namedShop(tx, name)?.id;
	if (!id) {
		id = tx.insert(shops).values({ name }).returning({ id: shops.id }).get().id;
		logEvent(tx, actor, 'shop_created', { listId: m.listId, payload: { shopId: id, name } });
	}
	setListShop(tx, actor, m.listId, id);
	return id;
}

export function renameShop(tx: Tx, actor: Actor, shopId: number, name: string): void {
	const shop = tx.select().from(shops).where(eq(shops.id, shopId)).get();
	if (!shop || shop.archivedAt) throw new MutationError(404, 'shop not found');
	const clean = cleanName(name);
	const taken = namedShop(tx, clean);
	if (taken && taken.id !== shopId) throw new MutationError(409, 'name taken');
	if (shop.name === clean) return;
	// naming a list's own shop makes it a shop like any other, offered on both lists
	tx.update(shops).set({ name: clean }).where(eq(shops.id, shopId)).run();
	logEvent(tx, actor, 'shop_renamed', { payload: { shopId, name: clean, previous: shop.name } });
}

/** The list's shop from now on; an open trip on the list moves along (mid-trip switch). */
export function setListShop(tx: Tx, actor: Actor, listId: number, shopId: number): void {
	offeredOn(tx, shopId, listId);
	const previous = listShopId(tx, listId);
	const open = tx
		.select()
		.from(trips)
		.where(and(eq(trips.listId, listId), isNull(trips.endedAt)))
		.get();
	if (previous === shopId && (!open || open.shopId === shopId)) return;
	tx.update(lists).set({ shopId }).where(eq(lists.id, listId)).run();
	if (open) tx.update(trips).set({ shopId }).where(eq(trips.id, open.id)).run();
	logEvent(tx, actor, 'shop_set', {
		listId,
		tripId: open?.id,
		payload: { shopId, previous }
	});
}

/**
 * A trip happened in another shop ("Was je in …?", or a card shown afterwards). An open trip just
 * moves; a finished one is taken out of the old shop's walking order and into the new one's, by
 * replaying every trip. The list follows when this was its latest shop.
 */
export function setTripShop(tx: Tx, actor: Actor, tripId: number, shopId: number): void {
	const trip = tx.select().from(trips).where(eq(trips.id, tripId)).get();
	if (!trip) throw new MutationError(404, 'trip not found');
	offeredOn(tx, shopId, trip.listId);
	if (trip.shopId === shopId) return;
	if (!trip.endedAt) return setListShop(tx, actor, trip.listId, shopId);

	tx.update(trips).set({ shopId }).where(eq(trips.id, tripId)).run();
	const list = tx.select().from(lists).where(eq(lists.id, trip.listId)).get()!;
	const later = tx
		.select({ id: trips.id })
		.from(trips)
		.where(and(eq(trips.listId, trip.listId), gt(trips.id, tripId)))
		.get();
	if (!later && list.shopId === trip.shopId)
		tx.update(lists).set({ shopId }).where(eq(lists.id, trip.listId)).run();
	logEvent(tx, actor, 'trip_shop_set', {
		listId: trip.listId,
		tripId,
		payload: { shopId, previous: trip.shopId }
	});
	recomputeOrderTx(tx);
}

/**
 * What a paired watch shows in shop mode (docs/WATCH.md): one list in walking order, as the
 * phone's shop mode groups it, with amounts already formatted in the watch's language. Pure,
 * over the same ListView the app reads.
 */
import type { NotBoughtReason } from '../../mutations';
import { groupByOrder } from '../../ordering';
import { formatQty } from '../../quantity';
import type { EntryView, ListKind, ListView } from '../../types';

export interface WatchEntry {
	id: number;
	name: string;
	/** "600 g", "×2"; null without an amount */
	amount: string | null;
	status: EntryView['status'];
	reason: NotBoughtReason | null;
	/** never ticked on a trip ("Nieuw · krijgt een plek bij je volgende ronde") */
	unplaced: boolean;
	/** a pause usually comes right before this one: the watch draws a small gap */
	gapBefore: boolean;
	/** put on the list after this trip started */
	addedDuringTrip: boolean;
}

export interface WatchList {
	/** compare with `since` on the next poll */
	version: number;
	list: { id: number; kind: ListKind; shop: string | null };
	lists: { kind: ListKind; open: number }[];
	trip: { id: number; startedAt: string } | null;
	/** meals still waiting for someone to check their ingredients on the phone (weekly list) */
	mealsToCheck: number;
	entries: WatchEntry[];
}

export function watchList(view: ListView, kind: ListKind): WatchList | null {
	const list = view.lists.find((l) => l.kind === kind);
	if (!list) return null;
	const trip = view.trips.find((t) => t.listId === list.id) ?? null;
	const shopId = trip?.shopId ?? list.shopId;
	const shop = view.shops.find((s) => s.id === shopId)?.name ?? null;
	const grouped = groupByOrder(view.entries.filter((e) => e.listId === list.id));

	const row = (e: EntryView, unplaced: boolean, gapBefore: boolean): WatchEntry => ({
		id: e.id,
		name: e.name,
		amount: formatQty(e.qty) || null,
		status: e.status,
		reason: e.status === 'not_bought' ? (e.notBought?.reason ?? null) : null,
		unplaced,
		gapBefore,
		addedDuringTrip: !!trip && e.createdAt > trip.startedAt
	});

	return {
		version: view.version,
		list: { id: list.id, kind: list.kind, shop },
		lists: view.lists.map((l) => ({ kind: l.kind, open: l.openCount })),
		trip: trip ? { id: trip.id, startedAt: trip.startedAt } : null,
		mealsToCheck: kind === 'weekly' ? (view.pendingCheck?.meals.length ?? 0) : 0,
		entries: [
			...grouped.unplaced.map((e) => row(e, true, false)),
			...grouped.placed.map(({ entry, gapBefore }) => row(entry, false, gapBefore))
		]
	};
}

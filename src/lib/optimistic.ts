/**
 * Apply mutations that haven't been confirmed by the server yet on top of the last server
 * snapshot, so the UI responds instantly. The server result replaces this on the next refresh.
 */
import type { Mutation } from './mutations';
import { displayName, normalizeName } from './normalize';
import { mergeQty, type Qty } from './quantity';
import type { EntryView, ListView } from './types';

export type ViewState = Pick<ListView, 'lists' | 'entries' | 'catalog'> & Partial<ListView>;

let tempId = -1;

export function applyPending(view: ViewState, pending: Mutation[]): ViewState {
	if (pending.length === 0) return view;
	let entries = view.entries.map((e) => ({ ...e }));
	/** list id → shop chosen while offline (the order itself follows on the refresh) */
	const shopOf = new Map<number, number>();
	let shops = view.shops;
	let categories = view.categories;
	let removed = view.removed;

	for (const m of pending) {
		switch (m.type) {
			case 'add': {
				const item =
					'id' in m.item
						? view.catalog.find((c) => c.id === (m.item as { id: number }).id)
						: view.catalog.find(
								(c) =>
									normalizeName(c.name) === normalizeName((m.item as { name: string }).name) ||
									c.aliases.some(
										(a) => normalizeName(a) === normalizeName((m.item as { name: string }).name)
									)
							);
				const name = item?.name ?? ('name' in m.item ? displayName(m.item.name) : '');
				const existing = entries.find(
					(e) => e.listId === m.listId && (item ? e.itemId === item.id : e.name === name)
				);
				if (existing) {
					existing.qty = mergeQty(existing.qty, m.qty);
					existing.lastAddedAt = new Date().toISOString();
				} else
					entries.push({
						...pendingEntry(m.listId, item?.id ?? tempId--, name, m.qty),
						id: tempId--,
						pendingAdd: m.id
					});
				break;
			}
			case 'set_qty':
				entries = entries.map((e) => (e.id === m.entryId ? { ...e, qty: m.qty } : e));
				break;
			case 'remove': {
				const entry = entries.find((e) => e.id === m.entryId);
				entries = entries.filter((e) => e.id !== m.entryId);
				if (removed && entry && entry.status !== 'bought') {
					removed = [
						{
							target: m.id,
							listId: entry.listId,
							itemId: entry.itemId,
							name: entry.name,
							qty: entry.qty,
							at: new Date().toISOString()
						},
						...removed.filter((r) => r.listId !== entry.listId || r.itemId !== entry.itemId)
					];
				}
				break;
			}
			case 'undo_remove': {
				const back = removed?.find((r) => r.target === m.target);
				if (!back) break;
				removed = removed!.filter((r) => r !== back);
				const open = entries.find(
					(e) => e.listId === back.listId && e.itemId === back.itemId && e.status !== 'bought'
				);
				if (open) open.qty = mergeQty(open.qty, back.qty);
				else
					entries.push({
						...pendingEntry(back.listId, back.itemId, back.name, back.qty),
						id: tempId--,
						pendingAdd: m.id
					});
				break;
			}
			case 'tick':
				entries = entries.map((e) => (e.id === m.entryId ? { ...e, status: 'bought' } : e));
				break;
			case 'untick':
				entries = entries.map((e) =>
					e.id === m.entryId ? { ...e, status: 'open', notBought: null } : e
				);
				break;
			case 'not_bought':
				entries = entries.map((e) =>
					e.id === m.entryId
						? {
								...e,
								status: 'not_bought',
								notBought: { at: m.at ?? new Date().toISOString(), reason: m.reason }
							}
						: e
				);
				break;
			case 'set_expiry':
				entries = entries.map((e) =>
					m.itemId !== undefined && e.itemId === m.itemId
						? { ...e, expiry: m.date ? { date: m.date, kind: m.kind } : null, datedBefore: m.kind }
						: e
				);
				break;
			case 'set_shop':
				shopOf.set(m.listId, m.shopId);
				break;
			case 'rename_shop':
				shops = shops?.map((x) => (x.id === m.shopId ? { ...x, name: m.name.trim() } : x));
				break;
			case 'set_item_category':
				entries = entries.map((e) =>
					e.itemId === m.itemId ? { ...e, categoryId: m.categoryId } : e
				);
				break;
			case 'rename_category':
				categories = categories?.map((c) =>
					c.id === m.categoryId ? { ...c, name: m.name.trim() } : c
				);
				break;
			case 'set_category_hue':
				categories = categories?.map((c) => (c.id === m.categoryId ? { ...c, hue: m.hue } : c));
				break;
			case 'remove_category':
				categories = categories?.filter((c) => c.id !== m.categoryId);
				entries = entries.map((e) =>
					e.categoryId === m.categoryId ? { ...e, categoryId: null } : e
				);
				break;
			// undo_add, checks, trips and new shops need server state; they show up after the refresh
		}
	}

	const lists = view.lists.map((l) => ({
		...l,
		shopId: shopOf.get(l.id) ?? l.shopId,
		openCount: entries.filter((e) => e.listId === l.id && e.status !== 'bought').length
	}));
	const trips = view.trips?.map((t) =>
		shopOf.has(t.listId) ? { ...t, shopId: shopOf.get(t.listId)! } : t
	);
	return {
		...view,
		lists,
		entries,
		...(trips && { trips }),
		...(shops && { shops }),
		...(categories && { categories }),
		...(removed && { removed })
	};
}

/** A not-yet-confirmed open entry, shown until the server's version arrives. */
function pendingEntry(listId: number, itemId: number, name: string, qty: Qty): EntryView {
	const at = new Date().toISOString();
	return {
		id: 0,
		listId,
		itemId,
		name,
		qty,
		status: 'open',
		notBought: null,
		order: { pos: 0.5, placed: false, gapBefore: false },
		expiry: null,
		datedBefore: null,
		categoryId: null,
		createdAt: at,
		lastAddedAt: at,
		addedBy: [],
		meals: [],
		mealIds: [],
		pending: true
	};
}

/**
 * Apply mutations that haven't been confirmed by the server yet on top of the last server
 * snapshot, so the UI responds instantly. The server result replaces this on the next refresh.
 */
import type { Mutation } from './mutations';
import { displayName, normalizeName } from './normalize';
import { mergeQty } from './quantity';
import type { ListView } from './types';

export type ViewState = Pick<ListView, 'lists' | 'entries' | 'catalog'> & Partial<ListView>;

let tempId = -1;

export function applyPending(view: ViewState, pending: Mutation[]): ViewState {
	if (pending.length === 0) return view;
	let entries = view.entries.map((e) => ({ ...e }));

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
				if (existing) existing.qty = mergeQty(existing.qty, m.qty);
				else
					entries.push({
						id: tempId--,
						listId: m.listId,
						itemId: item?.id ?? tempId--,
						name,
						qty: m.qty,
						status: 'open',
						notBought: null,
						order: { pos: 0.5, placed: false, gapBefore: false },
						expiry: null,
						datedBefore: null,
						createdAt: new Date().toISOString(),
						addedBy: [],
						meals: [],
						mealIds: [],
						pending: true,
						pendingAdd: m.id
					});
				break;
			}
			case 'set_qty':
				entries = entries.map((e) => (e.id === m.entryId ? { ...e, qty: m.qty } : e));
				break;
			case 'remove':
				entries = entries.filter((e) => e.id !== m.entryId);
				break;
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
			// undo_add, checks and trips need server state; they show up after the refresh
		}
	}

	const lists = view.lists.map((l) => ({
		...l,
		openCount: entries.filter((e) => e.listId === l.id && e.status !== 'bought').length
	}));
	return { ...view, lists, entries };
}

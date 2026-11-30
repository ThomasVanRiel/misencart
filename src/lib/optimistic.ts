/**
 * Apply mutations that haven't been confirmed by the server yet on top of the last server
 * snapshot, so the UI responds instantly. The server result replaces this on the next refresh.
 */
import type { Mutation } from './mutations';
import { displayName, normalizeName } from './normalize';
import { mergeQty } from './quantity';
import type { CatalogItem, EntryView, ListSummary } from './types';

export interface ViewState {
	version?: number;
	lists: ListSummary[];
	entries: EntryView[];
	catalog: CatalogItem[];
}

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
						createdAt: new Date().toISOString(),
						addedBy: [],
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
			case 'tick':
				entries = entries.filter((e) => e.id !== m.entryId);
				break;
			// untick and undo_add need server state; they show up after the refresh
		}
	}

	const lists = view.lists.map((l) => ({
		...l,
		openCount: entries.filter((e) => e.listId === l.id).length
	}));
	return { ...view, lists, entries };
}

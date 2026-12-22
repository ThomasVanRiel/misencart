/** Small per-device UI state. */
import { isListOrder, type ListOrder } from '#lib/ordering.ts';
import type { ListKind } from '#lib/types.ts';

const KEY = 'misencart.activeList';
const ORDER_KEY = 'misencart:list-order';

function load(): ListKind {
	try {
		const v = localStorage.getItem(KEY);
		if (v === 'weekly' || v === 'bulk') return v;
	} catch {
		// private mode or SSR
	}
	return 'weekly';
}

function loadOrder(): ListOrder {
	try {
		const v = localStorage.getItem(ORDER_KEY);
		if (isListOrder(v)) return v;
	} catch {
		// private mode or SSR
	}
	return 'category';
}

class Ui {
	/** which list the Lijst tab shows and the add sheet adds to */
	activeList = $state<ListKind>(typeof window === 'undefined' ? 'weekly' : load());

	setActiveList(kind: ListKind) {
		this.activeList = kind;
		try {
			localStorage.setItem(KEY, kind);
		} catch {
			// ignore
		}
	}

	/** how the list is ordered outside shop mode */
	listOrder = $state<ListOrder>(typeof window === 'undefined' ? 'category' : loadOrder());

	setListOrder(order: ListOrder) {
		this.listOrder = order;
		try {
			localStorage.setItem(ORDER_KEY, order);
		} catch {
			// ignore
		}
	}
}

export const ui = new Ui();

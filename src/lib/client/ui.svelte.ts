/** Small per-device UI state. */
import type { ListKind } from '#lib/types.ts';

const KEY = 'misencart.activeList';

function load(): ListKind {
	try {
		const v = localStorage.getItem(KEY);
		if (v === 'weekly' || v === 'bulk') return v;
	} catch {
		// private mode or SSR
	}
	return 'weekly';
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
}

export const ui = new Ui();

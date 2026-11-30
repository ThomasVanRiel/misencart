/** View types shared by server loaders and client components. */
import type { PickKind } from './mutations';
import type { ParsedLine } from './parse';
import type { Qty } from './quantity';

export type ListKind = 'weekly' | 'bulk';

export interface ListSummary {
	id: number;
	kind: ListKind;
	openCount: number;
}

export interface EntryView {
	id: number;
	listId: number;
	itemId: number;
	name: string;
	qty: Qty;
	createdAt: string;
	/** member names, oldest first, deduplicated */
	addedBy: string[];
	/** meal ids this entry is for (M5) */
	mealIds: number[];
	/** client-side only: not yet confirmed by the server */
	pending?: boolean;
	/** client-side only: id of the add mutation that created this not-yet-confirmed entry */
	pendingAdd?: string;
}

export interface CatalogItem {
	id: number;
	name: string;
	aliases: string[];
	freq: number;
	lastAddedAt: string | null;
}

export interface ListView {
	/** id of the latest event included in this view; increases with every change */
	version: number;
	lists: ListSummary[];
	entries: EntryView[];
	catalog: CatalogItem[];
}

/** What the add sheet asks the layout to add. */
export interface AddRequest {
	/** existing product, or a name to create */
	item: { id: number; name: string } | { name: string };
	line: ParsedLine;
	search?: { query: string; kind: PickKind };
}

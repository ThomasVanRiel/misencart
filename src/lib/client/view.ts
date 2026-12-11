import { getContext, setContext } from 'svelte';
import type { AddRequest, EntryView, ListView, RemovedView } from '#lib/types.ts';

export interface AppContext {
	/** the list view with pending changes applied */
	view: () => ListView;
	openAdd: () => void;
	add: (requests: AddRequest[]) => void;
	/** plan a recipe as a one-off meal and open the check screen */
	planRecipe: (recipeId: number) => Promise<void>;
	openEntry: (entry: EntryView) => Promise<void>;
	tick: (entry: EntryView) => Promise<void>;
	/** take an entry off the list (undo toast) */
	remove: (entry: EntryView) => Promise<void>;
	/** put a removed entry back as it was ("Recent verwijderd") */
	restore: (removed: RemovedView) => void;
	/** the server id of an entry, waiting for its add to be confirmed if it's still pending */
	confirmedId: (entry: EntryView) => Promise<number | undefined>;
	/** start (or join) a trip on this list and open shop mode */
	startShopping: (listId: number) => Promise<void>;
	/** the check screen: side panel on a large screen, else the /check page */
	openCheck: () => Promise<void>;
	/** click handler for links to /check (opens the side panel when there's room) */
	checkLink: (event: MouseEvent) => void;
}

const KEY = Symbol('app');

/** Provided by the (tabs) layout. */
export function provideApp(ctx: AppContext) {
	setContext(KEY, ctx);
}

export function useApp(): AppContext {
	return getContext<AppContext>(KEY);
}

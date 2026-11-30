import { getContext, setContext } from 'svelte';
import type { EntryView, ListView } from '#lib/types.ts';

export interface AppContext {
	/** the list view with pending changes applied */
	view: () => ListView;
	openAdd: () => void;
	openEntry: (entry: EntryView) => Promise<void>;
	tick: (entry: EntryView) => Promise<void>;
}

const KEY = Symbol('app');

/** Provided by the (tabs) layout. */
export function provideApp(ctx: AppContext) {
	setContext(KEY, ctx);
}

export function useApp(): AppContext {
	return getContext<AppContext>(KEY);
}

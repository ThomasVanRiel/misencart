/** Grouping entries: by category or last added on the Lijst tab, by walking order in shop mode. */

export interface EntryOrder {
	/** learned position, or an estimate when not placed (0 = entrance, 1 = checkout) */
	pos: number;
	/** ticked on at least one trip */
	placed: boolean;
	/** a pause usually comes right before this item */
	gapBefore: boolean;
}

export interface Grouped<T> {
	/** never ticked on a trip ("Nog geen plek"), by estimated position */
	unplaced: T[];
	/** in walking order; `gapBefore` draws a separator */
	placed: { entry: T; gapBefore: boolean }[];
}

/**
 * Before the first trip on a list nothing is placed: then everything is one estimated order
 * (no "Nog geen plek" group, which would hold the whole list).
 */
export function groupByOrder<T extends { name: string; order: EntryOrder }>(
	entries: T[]
): Grouped<T> {
	const byPos = (a: T, b: T) => a.order.pos - b.order.pos || a.name.localeCompare(b.name, 'nl');
	const placed = entries.filter((e) => e.order.placed).sort(byPos);
	const unplaced = entries.filter((e) => !e.order.placed).sort(byPos);
	if (placed.length === 0) {
		return { unplaced: [], placed: unplaced.map((entry) => ({ entry, gapBefore: false })) };
	}
	return {
		unplaced,
		placed: placed.map((entry, i) => ({ entry, gapBefore: i > 0 && entry.order.gapBefore }))
	};
}

export interface CategoryGroup<T, C> {
	/** null: products without a category, always last */
	category: C | null;
	entries: T[];
}

/**
 * The Lijst tab outside shop mode: one group per category, in the family's category order,
 * alphabetical within; products without a category last. Shop mode keeps the walking order.
 */
export function groupByCategory<
	T extends { name: string; categoryId: number | null },
	C extends { id: number }
>(entries: T[], categories: C[]): CategoryGroup<T, C>[] {
	const byName = (a: T, b: T) =>
		a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
	const known = new Set(categories.map((c) => c.id));
	const groups: CategoryGroup<T, C>[] = categories.map((category) => ({
		category,
		entries: entries.filter((e) => e.categoryId === category.id).sort(byName)
	}));
	groups.push({
		category: null,
		entries: entries.filter((e) => e.categoryId === null || !known.has(e.categoryId)).sort(byName)
	});
	return groups.filter((g) => g.entries.length);
}

/** How the Lijst tab orders its entries, picked per device. */
export const LIST_ORDERS = ['category', 'added'] as const;
export type ListOrder = (typeof LIST_ORDERS)[number];

export function isListOrder(value: unknown): value is ListOrder {
	return LIST_ORDERS.includes(value as ListOrder);
}

/** Newest first; at the same moment (a meal's ingredients) the one later in the list first. */
export function sortByLastAdded<T extends { lastAddedAt: string }>(entries: T[]): T[] {
	return entries
		.toReversed()
		.sort((a, b) => (a.lastAddedAt === b.lastAddedAt ? 0 : a.lastAddedAt < b.lastAddedAt ? 1 : -1));
}

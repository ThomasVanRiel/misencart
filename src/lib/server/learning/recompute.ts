import { and, eq, isNull, ne } from 'drizzle-orm';
import type { Db } from '../db/client';
import { events, itemAliases, items } from '../db/schema';
import { recomputeOrder } from '../list/trips';
import { rebuildFlat } from '../recipes/recipes';
import { learnAliases, type SearchPick } from './aliases';

/**
 * Rebuild everything derived from the event log. Safe to run at any time.
 * Search aliases, the walking order (item_stats) replayed from all finished trips, and recipes
 * with their sub-recipes expanded (recipe_flat).
 */
export function recompute(db: Db): { searchAliases: number; trips: number; tripsUsed: number } {
	db.transaction((tx) => rebuildFlat(tx));
	const order = recomputeOrder(db);
	const aliases = recomputeAliases(db);
	return { searchAliases: aliases, trips: order.trips, tripsUsed: order.used };
}

function recomputeAliases(db: Db): number {
	return db.transaction((tx) => {
		tx.delete(itemAliases).where(eq(itemAliases.source, 'search')).run();

		const known = tx
			.select({ id: items.id, normalizedName: items.normalizedName })
			.from(items)
			.where(isNull(items.archivedAt))
			.all()
			.map((i) => ({ ...i, normalizedAliases: [] as string[] }));
		const byId = new Map(known.map((k) => [k.id, k]));
		for (const a of tx
			.select({ itemId: itemAliases.itemId, alias: itemAliases.normalizedAlias })
			.from(itemAliases)
			.where(ne(itemAliases.source, 'search'))
			.all()) {
			byId.get(a.itemId)?.normalizedAliases.push(a.alias);
		}

		const picks = tx
			.select({ payload: events.payload })
			.from(events)
			.where(and(eq(events.type, 'search_pick')))
			.orderBy(events.id)
			.all()
			.map((r) => r.payload as unknown as SearchPick);

		const learned = learnAliases(picks, known);
		for (const l of learned) {
			tx.insert(itemAliases)
				.values({ itemId: l.itemId, alias: l.alias, normalizedAlias: l.alias, source: 'search' })
				.onConflictDoNothing()
				.run();
		}
		return learned.length;
	});
}

import { and, eq, inArray, isNull, notExists, sql } from 'drizzle-orm';
import { normalizeName } from '../../normalize';
import { mergeQty, type Qty } from '../../quantity';
import type { Db } from '../db/client';
import {
	events,
	items,
	listEntries,
	mealChecks,
	meals,
	members,
	recipeIngredients,
	recipes
} from '../db/schema';
import { COLD_START_STAPLES } from '../learning/config';
import { initialDecision, skipStats, type CheckReason, type Decision } from '../learning/skip';
import { addToList, logEvent, MutationError, type Actor, type Tx } from '../list/mutations';

type Reader = Db | Tx;

export interface CheckLine {
	itemId: number;
	name: string;
	qty: Qty;
	/** "Curry", "Tacos ×2" */
	meals: string[];
	mealIds: number[];
	decision: Decision;
	reason: CheckReason;
	lastBoughtAt: string | null;
}

export interface CheckView {
	meals: { id: number; title: string; addedBy: string | null }[];
	/** lines to decide on, "Te kopen" and "Wellicht in huis" */
	lines: CheckLine[];
	/** products already on the list: merged without asking */
	onList: { itemId: number; name: string; qty: Qty }[];
}

const STAPLES = new Set(COLD_START_STAPLES.map(normalizeName));

export function scaleQty(qty: Qty, factor: number): Qty {
	if (factor === 1) return qty;
	return qty.map((p) => ({ ...p, value: Math.round(p.value * factor * 100) / 100 }));
}

/** Ingredient lines of planned meals that have no decision yet. */
function pendingRows(db: Reader, mealIds?: number[]) {
	return db
		.select({
			mealId: meals.id,
			title: meals.title,
			multiplier: meals.multiplier,
			addedBy: members.name,
			itemId: recipeIngredients.itemId,
			name: items.name,
			normalizedName: items.normalizedName,
			qty: recipeIngredients.qty,
			optional: recipeIngredients.optional
		})
		.from(meals)
		.innerJoin(recipes, eq(recipes.id, meals.recipeId))
		.innerJoin(recipeIngredients, eq(recipeIngredients.recipeId, meals.recipeId))
		.innerJoin(items, eq(items.id, recipeIngredients.itemId))
		.leftJoin(members, eq(members.id, meals.addedBy))
		.where(
			and(
				eq(meals.status, 'planned'),
				mealIds ? inArray(meals.id, mealIds) : undefined,
				notExists(
					db
						.select({ one: sql`1` })
						.from(mealChecks)
						.where(
							and(eq(mealChecks.mealId, meals.id), eq(mealChecks.itemId, recipeIngredients.itemId))
						)
				)
			)
		)
		.orderBy(meals.id, recipeIngredients.position)
		.all();
}

function decisionsByItem(db: Reader, itemIds: number[]): Map<number, Decision[]> {
	const map = new Map<number, Decision[]>();
	if (!itemIds.length) return map;
	const rows = db
		.select({ itemId: events.itemId, payload: events.payload })
		.from(events)
		.where(and(eq(events.type, 'check_decision'), inArray(events.itemId, itemIds)))
		.orderBy(events.id)
		.all();
	for (const r of rows) {
		const decision = (r.payload as { decision?: Decision } | null)?.decision;
		if (!r.itemId || (decision !== 'buy' && decision !== 'have')) continue;
		map.set(r.itemId, [...(map.get(r.itemId) ?? []), decision]);
	}
	return map;
}

function lastBought(db: Reader, itemIds: number[]): Map<number, string> {
	if (!itemIds.length) return new Map();
	const rows = db
		.select({ itemId: events.itemId, at: sql<string>`max(${events.at})` })
		.from(events)
		.where(and(eq(events.type, 'entry_ticked'), inArray(events.itemId, itemIds)))
		.groupBy(events.itemId)
		.all();
	return new Map(rows.map((r) => [r.itemId!, r.at]));
}

function openItemIds(db: Reader, listId: number): Set<number> {
	return new Set(
		db
			.select({ itemId: listEntries.itemId })
			.from(listEntries)
			.where(and(eq(listEntries.listId, listId), eq(listEntries.status, 'open')))
			.all()
			.map((r) => r.itemId)
	);
}

export function getCheckView(db: Reader, listId: number, mealIds?: number[]): CheckView {
	const rows = pendingRows(db, mealIds);
	const mealsOut = new Map<number, CheckView['meals'][number]>();
	const groups = new Map<
		number,
		{
			name: string;
			normalizedName: string;
			qty: Qty;
			titles: string[];
			mealIds: number[];
			allOptional: boolean;
		}
	>();

	for (const r of rows) {
		if (!mealsOut.has(r.mealId))
			mealsOut.set(r.mealId, { id: r.mealId, title: r.title, addedBy: r.addedBy });
		const g = groups.get(r.itemId) ?? {
			name: r.name,
			normalizedName: r.normalizedName,
			qty: [],
			titles: [],
			mealIds: [],
			allOptional: true
		};
		g.qty = mergeQty(g.qty, scaleQty(r.qty, r.multiplier));
		g.titles.push(r.title);
		if (!g.mealIds.includes(r.mealId)) g.mealIds.push(r.mealId);
		g.allOptional &&= r.optional;
		groups.set(r.itemId, g);
	}

	const ids = [...groups.keys()];
	const history = decisionsByItem(db, ids);
	const bought = lastBought(db, ids);
	const onListIds = openItemIds(db, listId);

	const lines: CheckLine[] = [];
	const onList: CheckView['onList'] = [];
	for (const [itemId, g] of groups) {
		if (onListIds.has(itemId)) {
			onList.push({ itemId, name: g.name, qty: g.qty });
			continue;
		}
		const { decision, reason } = initialDecision({
			optional: g.allOptional,
			stats: skipStats(history.get(itemId) ?? []),
			isStaple: STAPLES.has(g.normalizedName)
		});
		lines.push({
			itemId,
			name: g.name,
			qty: g.qty,
			meals: countTitles(g.titles),
			mealIds: g.mealIds,
			decision,
			reason,
			lastBoughtAt: bought.get(itemId) ?? null
		});
	}
	return { meals: [...mealsOut.values()], lines, onList };
}

/** ["Tacos", "Curry", "Tacos"] → ["Tacos ×2", "Curry"] */
export function countTitles(titles: string[]): string[] {
	const counts = new Map<string, number>();
	for (const t of titles) counts.set(t, (counts.get(t) ?? 0) + 1);
	return [...counts].map(([t, n]) => (n > 1 ? `${t} ×${n}` : t));
}

/** Plan a recipe as a meal. `date` null: a one-off from the add sheet, straight to checking. */
export function planMeal(
	tx: Tx,
	actor: Actor,
	recipeId: number,
	date: string | null = null
): number {
	const recipe = tx
		.select({ name: recipes.name })
		.from(recipes)
		.where(and(eq(recipes.id, recipeId), isNull(recipes.archivedAt)))
		.get();
	if (!recipe) throw new MutationError(404, 'recipe not found');
	const mealId = tx
		.insert(meals)
		.values({ recipeId, title: recipe.name, date, addedBy: actor.memberId })
		.returning({ id: meals.id })
		.get().id;
	logEvent(tx, actor, 'meal_added', { mealId, payload: { recipeId, date } });
	return mealId;
}

/**
 * Apply check-screen decisions for the given meals. Products already on the list are merged
 * in. Missing decisions fall back to the suggested one. Lines decided meanwhile (by someone
 * else) are skipped, so applying twice is harmless.
 */
export function applyCheck(
	tx: Tx,
	actor: Actor,
	input: { listId: number; mealIds: number[]; decisions: Map<number, Decision> }
): { added: number } {
	const view = getCheckView(tx, input.listId, input.mealIds);
	const rows = pendingRows(tx, input.mealIds);
	let added = 0;

	const record = (itemId: number, mealIds: number[], decision: Decision) => {
		for (const mealId of mealIds) {
			tx.insert(mealChecks)
				.values({ mealId, itemId, decision, decidedBy: actor.memberId })
				.onConflictDoNothing()
				.run();
		}
	};

	for (const line of view.lines) {
		const decision = input.decisions.get(line.itemId) ?? line.decision;
		logEvent(tx, actor, 'check_decision', {
			itemId: line.itemId,
			listId: input.listId,
			payload: { decision, mealIds: line.mealIds, suggested: line.decision }
		});
		if (decision === 'buy') {
			addToList(tx, actor, {
				listId: input.listId,
				itemId: line.itemId,
				qty: line.qty,
				mealIds: line.mealIds
			});
			added++;
		}
		record(line.itemId, line.mealIds, decision);
	}

	for (const item of view.onList) {
		const mealIds = [...new Set(rows.filter((r) => r.itemId === item.itemId).map((r) => r.mealId))];
		addToList(tx, actor, { listId: input.listId, itemId: item.itemId, qty: item.qty, mealIds });
		record(item.itemId, mealIds, 'buy');
		added++;
	}
	return { added };
}

/** For the banner: meals still waiting to be checked. */
export function pendingCheckSummary(db: Reader, listId: number) {
	const view = getCheckView(db, listId);
	if (!view.meals.length) return null;
	return {
		meals: view.meals,
		items: view.lines.length + view.onList.length
	};
}

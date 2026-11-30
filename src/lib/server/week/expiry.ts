import { and, eq, inArray, lt, ne, sql } from 'drizzle-orm';
import type { ExpiryInfo } from '../../types';
import type { IsoDate } from '../../week';
import type { Db } from '../db/client';
import { events, expiries, items, meals, recipeFlat, type ExpiryKind } from '../db/schema';
import { logEvent, type Actor, type Tx } from '../list/mutations';

type Reader = Db | Tx;

/** Set (or with `date` null: clear) the date of a product. One active date per product. */
export function setExpiry(
	tx: Tx,
	actor: Actor,
	input: {
		itemId: number;
		date: IsoDate | null;
		kind: ExpiryKind;
		entryId?: number;
		mealId?: number;
	}
): void {
	tx.delete(expiries).where(eq(expiries.itemId, input.itemId)).run();
	if (input.date) {
		tx.insert(expiries)
			.values({
				itemId: input.itemId,
				date: input.date,
				kind: input.kind,
				entryId: input.entryId ?? null,
				mealId: input.mealId ?? null,
				createdBy: actor.memberId
			})
			.run();
	}
	logEvent(tx, actor, 'expiry_set', {
		itemId: input.itemId,
		entryId: input.entryId,
		mealId: input.mealId,
		payload: { date: input.date, kind: input.kind }
	});
}

/**
 * A meal was made or skipped: its ingredients' dates are no longer needed, unless another
 * planned meal still uses that product.
 */
export function clearExpiriesForMeal(tx: Tx, mealId: number): void {
	const meal = tx.select().from(meals).where(eq(meals.id, mealId)).get();
	if (!meal) return;
	const fromRecipe = meal.recipeId
		? tx
				.select({ itemId: recipeFlat.itemId })
				.from(recipeFlat)
				.where(eq(recipeFlat.recipeId, meal.recipeId))
				.all()
		: [];
	const forMeal = tx
		.select({ itemId: expiries.itemId })
		.from(expiries)
		.where(eq(expiries.mealId, mealId))
		.all();
	const itemIds = [...new Set([...fromRecipe, ...forMeal].map((r) => r.itemId))];
	if (!itemIds.length) return;
	const stillNeeded = new Set(
		tx
			.select({ itemId: recipeFlat.itemId })
			.from(meals)
			.innerJoin(recipeFlat, eq(recipeFlat.recipeId, meals.recipeId))
			.where(
				and(eq(meals.status, 'planned'), ne(meals.id, mealId), inArray(recipeFlat.itemId, itemIds))
			)
			.all()
			.map((r) => r.itemId)
	);
	const done = itemIds.filter((id) => !stillNeeded.has(id));
	if (done.length) tx.delete(expiries).where(inArray(expiries.itemId, done)).run();
}

/** Week rollover: dates from before this week are gone. */
export function pruneExpiries(tx: Tx, monday: IsoDate): void {
	tx.delete(expiries).where(lt(expiries.date, monday)).run();
}

/** Active dates by product. */
export function activeExpiries(
	db: Reader
): Map<number, { date: IsoDate; kind: ExpiryKind; name: string; mealId: number | null }> {
	return new Map(
		db
			.select({
				itemId: expiries.itemId,
				date: expiries.date,
				kind: expiries.kind,
				name: items.name,
				mealId: expiries.mealId
			})
			.from(expiries)
			.innerJoin(items, eq(items.id, expiries.itemId))
			.all()
			.map((e) => [e.itemId, { date: e.date, kind: e.kind, name: e.name, mealId: e.mealId }])
	);
}

/** Products someone dated before, with the kind they used last (shop mode offers chips). */
export function datedBefore(db: Reader): Map<number, ExpiryKind> {
	const rows = db
		.select({
			itemId: events.itemId,
			kind: sql<string | null>`json_extract(${events.payload}, '$.kind')`,
			date: sql<string | null>`json_extract(${events.payload}, '$.date')`
		})
		.from(events)
		.where(eq(events.type, 'expiry_set'))
		.orderBy(events.id)
		.all();
	const map = new Map<number, ExpiryKind>();
	for (const r of rows) {
		if (r.itemId && r.date && (r.kind === 'use_by' || r.kind === 'best_before'))
			map.set(r.itemId, r.kind);
	}
	return map;
}

/**
 * The most urgent date among a meal's ingredients: the earliest "use by", else the earliest
 * "best before". `late` when a use-by date falls before the meal's day.
 */
export function mealExpiry(
	mealDate: IsoDate | null,
	ingredientDates: { name: string; date: IsoDate; kind: ExpiryKind }[]
): ExpiryInfo | null {
	const pick = (kind: ExpiryKind) =>
		ingredientDates.filter((d) => d.kind === kind).sort((a, b) => a.date.localeCompare(b.date))[0];
	const urgent = pick('use_by') ?? pick('best_before');
	if (!urgent) return null;
	const late = urgent.kind === 'use_by' && mealDate !== null && urgent.date < mealDate;
	return { itemName: urgent.name, date: urgent.date, kind: urgent.kind, late };
}

/**
 * "Tacos naar woensdag?": for a meal planned after its use-by date, the latest free day
 * between today and that date. Null when there is no such day.
 */
export function suggestMove(
	useBy: IsoDate,
	today: IsoDate,
	days: { date: IsoDate; mealCount: number }[]
): IsoDate | null {
	const free = days
		.filter((d) => d.mealCount === 0 && d.date >= today && d.date <= useBy)
		.map((d) => d.date)
		.sort();
	return free.at(-1) ?? null;
}

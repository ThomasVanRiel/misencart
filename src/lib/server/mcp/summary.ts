/**
 * `GET /api/summary`: a few numbers for a dashboard (gethomepage.dev's `customapi` widget, Home
 * Assistant's REST sensor). Flat JSON so every field maps to one tile. Read-only, any scope.
 */
import { and, asc, count, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { addDays, mondayOf, type IsoDate } from '../../week';
import type { Db } from '../db/client';
import { expiries, listEntries, lists, meals } from '../db/schema';
import { pendingCheckSummary } from '../recipes/check';

/** A dated product counts as expiring when its date is at most this many days away. */
export const EXPIRING_DAYS = 2;

export type Summary = {
	/** entries still to buy on the weekly list (open or not bought last time) */
	weekly: number;
	/** the same on the big-shop list */
	bulk: number;
	/** today's meals, " · " between them; "" when nothing is planned */
	today: string;
	/** meals still planned from today to Sunday */
	meals_left: number;
	/** planned meals whose ingredients nobody has checked yet */
	to_check: number;
	/** products whose date is today or within EXPIRING_DAYS days (or already past) */
	expiring: number;
};

export function getSummary(db: Db, today: IsoDate): Summary {
	const perList = db
		.select({ kind: lists.kind, n: count(listEntries.id) })
		.from(lists)
		.leftJoin(
			listEntries,
			and(eq(listEntries.listId, lists.id), inArray(listEntries.status, ['open', 'not_bought']))
		)
		.groupBy(lists.id)
		.all();
	const listCount = (kind: 'weekly' | 'bulk') =>
		perList.filter((l) => l.kind === kind).reduce((sum, l) => sum + l.n, 0);

	const todays = db
		.select({ title: meals.title })
		.from(meals)
		.where(and(eq(meals.date, today), ne(meals.status, 'skipped')))
		.orderBy(asc(meals.position), asc(meals.id))
		.all();

	const sunday = addDays(mondayOf(today), 6);
	const left = db
		.select({ n: count() })
		.from(meals)
		.where(and(eq(meals.status, 'planned'), gte(meals.date, today), lte(meals.date, sunday)))
		.get();

	const weekly = db.select({ id: lists.id }).from(lists).where(eq(lists.kind, 'weekly')).get();
	const check = weekly ? pendingCheckSummary(db, weekly.id) : null;

	const expiring = db
		.select({ n: sql<number>`count(distinct ${expiries.itemId})` })
		.from(expiries)
		.where(lte(expiries.date, addDays(today, EXPIRING_DAYS)))
		.get();

	return {
		weekly: listCount('weekly'),
		bulk: listCount('bulk'),
		today: todays.map((m) => m.title).join(' · '),
		meals_left: left?.n ?? 0,
		to_check: check?.meals.length ?? 0,
		expiring: expiring?.n ?? 0
	};
}

/**
 * A recipe's history and the family's "Volgende keer" note, for the recipe page and MCP:
 * facts from the week menu, never a score.
 */
import { and, asc, eq, gte, isNotNull } from 'drizzle-orm';
import type { IsoDate } from '../../week';
import type { Db } from '../db/client';
import { meals, members, recipes } from '../db/schema';
import { usualWeekday } from '../learning/habit';

export interface RecipeHistory {
	/** how often it was marked made */
	made: number;
	lastMade: IsoDate | null;
	/** 0 = Sunday; null without a clear habit (`usualWeekday`) */
	usualDay: number | null;
	/** the next day it's planned on, today included */
	nextPlanned: IsoDate | null;
	note: { text: string; by: string | null; at: string } | null;
}

export function recipeHistory(db: Db, recipeId: number, today: IsoDate): RecipeHistory {
	const made = db
		.select({ date: meals.date })
		.from(meals)
		.where(and(eq(meals.recipeId, recipeId), eq(meals.status, 'made'), isNotNull(meals.date)))
		.orderBy(asc(meals.date))
		.all()
		.map((m) => m.date as IsoDate);
	const next = db
		.select({ date: meals.date })
		.from(meals)
		.where(and(eq(meals.recipeId, recipeId), eq(meals.status, 'planned'), gte(meals.date, today)))
		.orderBy(asc(meals.date))
		.get();
	const row = db
		.select({ text: recipes.note, by: members.name, at: recipes.noteAt })
		.from(recipes)
		.leftJoin(members, eq(members.id, recipes.noteBy))
		.where(eq(recipes.id, recipeId))
		.get();
	return {
		made: made.length,
		lastMade: made.at(-1) ?? null,
		usualDay: usualWeekday(made, today),
		nextPlanned: (next?.date as IsoDate | undefined) ?? null,
		note: row?.text && row.at ? { text: row.text, by: row.by, at: row.at } : null
	};
}

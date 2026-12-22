import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm';
import { addDays, isoWeek, mondayOf, type IsoDate } from '../../week';
import type { MealView, WeekView } from '../../types';
import type { Db } from '../db/client';
import {
	dayNotes,
	familyNote,
	entrySources,
	expiries,
	items,
	mealChecks,
	meals,
	members,
	recipeFlat,
	recipes
} from '../db/schema';
import { activeExpiries, clearExpiriesForMeal, mealExpiry, suggestMove } from './expiry';
import { isFresh } from '../learning/categories';
import { leftoverHint, type Bought, type Candidate } from '../learning/overlap';
import { suggestMeals, type MadeHistory, type Suggestion } from '../learning/suggest';
import { logEvent, MutationError, type Actor, type Tx } from '../list/mutations';

type Reader = Db | Tx;

function mealRows(db: Reader, where: ReturnType<typeof and>) {
	return db
		.select({
			id: meals.id,
			date: meals.date,
			position: meals.position,
			title: meals.title,
			recipeId: meals.recipeId,
			addedBy: members.name,
			addedById: meals.addedBy,
			status: meals.status,
			ingredientCount: sql<number>`(select count(*) from recipe_flat ri where ri.recipe_id = ${meals.recipeId})`,
			toCheck: sql<number>`(select count(*) from recipe_flat ri where ri.recipe_id = ${meals.recipeId} and not exists (select 1 from meal_checks mc where mc.meal_id = ${meals.id} and mc.item_id = ri.item_id))`
		})
		.from(meals)
		.leftJoin(members, eq(members.id, meals.addedBy))
		.where(where)
		.orderBy(asc(meals.date), asc(meals.position), asc(meals.id))
		.all()
		.map((m) => ({
			...m,
			toCheck: m.status === 'planned' ? m.toCheck : 0,
			expiry: null as MealView['expiry'],
			ingredients: [] as MealView['ingredients']
		}));
}

/**
 * Attach ingredient dates and the most urgent one to meals: the recipe's products, plus any
 * product dated for this meal in particular (also for free-text meals).
 */
function withExpiries(db: Reader, list: MealView[]): MealView[] {
	if (!list.length) return list;
	const recipeIds = [
		...new Set(list.map((m) => m.recipeId).filter((id): id is number => id !== null))
	];
	const ingredients = db
		.select({
			recipeId: recipeFlat.recipeId,
			itemId: recipeFlat.itemId,
			name: items.name,
			qty: recipeFlat.qty
		})
		.from(recipeFlat)
		.innerJoin(items, eq(items.id, recipeFlat.itemId))
		.where(inArray(recipeFlat.recipeId, recipeIds))
		.orderBy(asc(recipeFlat.position))
		.all();
	const dates = activeExpiries(db);
	return list.map((m) => {
		const own: MealView['ingredients'] = ingredients
			.filter((i) => i.recipeId === m.recipeId)
			.map((i) => {
				const e = dates.get(i.itemId);
				return {
					itemId: i.itemId,
					name: i.name,
					qty: i.qty,
					date: e?.date ?? null,
					kind: e?.kind ?? null,
					extra: false
				};
			});
		for (const [itemId, e] of dates) {
			if (e.mealId === m.id && !own.some((i) => i.itemId === itemId))
				own.push({ itemId, name: e.name, qty: [], date: e.date, kind: e.kind, extra: true });
		}
		if (!own.length) return m;
		const dated = own
			.filter((i) => i.date && i.kind)
			.map((i) => ({ name: i.name, date: i.date!, kind: i.kind! }));
		return {
			...m,
			ingredients: own,
			expiry: m.status === 'planned' ? mealExpiry(m.date, dated) : null
		};
	});
}

export function getWeekView(db: Reader, today: IsoDate): WeekView {
	const monday = mondayOf(today);
	// meals already planned further ahead stay visible, however far
	const lastPlanned = db
		.select({ date: sql<IsoDate | null>`max(${meals.date})` })
		.from(meals)
		.where(gte(meals.date, today))
		.get()?.date;
	const nextSunday = addDays(monday, 13);
	const lastDay = lastPlanned && lastPlanned > nextSunday ? lastPlanned : nextSunday;
	const inWeek = withExpiries(
		db,
		mealRows(db, and(gte(meals.date, monday), lte(meals.date, lastDay)))
	);
	const carryOver = withExpiries(
		db,
		mealRows(db, and(lt(meals.date, monday), eq(meals.status, 'planned')))
	);

	const notes = new Map(
		db
			.select({ date: dayNotes.date, note: dayNotes.note })
			.from(dayNotes)
			.where(and(gte(dayNotes.date, monday), lte(dayNotes.date, lastDay)))
			.orderBy(asc(dayNotes.date))
			.all()
			.map((n) => [n.date, n.note])
	);
	const day = (date: IsoDate) => ({
		date,
		note: notes.get(date) ?? null,
		meals: inWeek.filter((m) => m.date === date)
	});
	const days = Array.from({ length: 7 }, (_, i) => day(addDays(monday, i)));
	// a meal planned later than this week: show every day up to it
	const lastMeal = inWeek.at(-1)?.date;
	while (lastMeal && days.at(-1)!.date < lastMeal) days.push(day(addDays(monday, days.length)));
	// so does a note next week; one further ahead waits, so a birthday in June adds no empty weeks
	const lastNote = [...notes.keys()].filter((d) => d <= nextSunday).at(-1);
	while (lastNote && days.at(-1)!.date < lastNote) days.push(day(addDays(monday, days.length)));
	// the last day shown has a meal: show the next day too, into next week, even when
	// earlier days are still free
	while (days.length < 14 && days.at(-1)!.meals.length) {
		days.push(day(addDays(monday, days.length)));
	}

	const plannedRecipes = new Set(
		[...inWeek, ...carryOver].map((m) => m.recipeId).filter((id): id is number => id !== null)
	);
	return {
		today,
		monday,
		week: isoWeek(monday),
		days,
		carryOver,
		suggestions: suggestions(db, today, plannedRecipes),
		leftover: leftover(db, today, [...inWeek, ...carryOver], plannedRecipes),
		moveSuggestion: moveSuggestion(days, today),
		familyNote: getFamilyNote(db),
		perishables: [...activeExpiries(db)]
			.map(([itemId, e]) => ({ itemId, name: e.name, date: e.date, kind: e.kind }))
			.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'nl'))
	};
}

/**
 * What is already on the menu from `from` for `days` days, by date: the titles of meals that
 * are planned or made (skipped ones leave the day free). Days without a meal are left out.
 */
export function menuDays(db: Reader, from: IsoDate, days: number): Record<IsoDate, string[]> {
	const to = addDays(from, days - 1);
	const out: Record<IsoDate, string[]> = {};
	for (const m of db
		.select({ date: meals.date, title: meals.title })
		.from(meals)
		.where(
			and(gte(meals.date, from), lte(meals.date, to), inArray(meals.status, ['planned', 'made']))
		)
		.orderBy(asc(meals.date), asc(meals.position), asc(meals.id))
		.all()) {
		if (m.date) (out[m.date] ??= []).push(m.title);
	}
	return out;
}

/** The first late meal that can move to an earlier free day. */
function moveSuggestion(days: WeekView['days'], today: IsoDate): WeekView['moveSuggestion'] {
	const counts = days.map((d) => ({
		date: d.date,
		// a made meal fills its day too; only a skipped one leaves it free
		mealCount: d.meals.filter((m) => m.status !== 'skipped').length
	}));
	for (const meal of days.flatMap((d) => d.meals)) {
		if (!meal.expiry?.late || meal.status !== 'planned') continue;
		const date = suggestMove(meal.expiry.date, today, counts);
		if (date) return { mealId: meal.id, title: meal.title, itemName: meal.expiry.itemName, date };
	}
	return null;
}

/** "Al even niet gemaakt": every recipe's made dates through `suggestMeals`. */
export function suggestions(db: Reader, today: IsoDate, exclude: Set<number>): Suggestion[] {
	return suggestMeals(madeHistory(db), today, exclude);
}

function madeHistory(db: Reader): MadeHistory[] {
	const rows = db
		.select({ recipeId: recipes.id, name: recipes.name, date: meals.date })
		.from(recipes)
		.innerJoin(meals, and(eq(meals.recipeId, recipes.id), eq(meals.status, 'made')))
		.where(and(isNull(recipes.archivedAt), isNotNull(meals.date)))
		.all();
	const byRecipe = new Map<number, MadeHistory>();
	for (const r of rows) {
		const h = byRecipe.get(r.recipeId) ?? { recipeId: r.recipeId, name: r.name, made: [] };
		h.made.push(r.date as IsoDate);
		byRecipe.set(r.recipeId, h);
	}
	return [...byRecipe.values()];
}

/**
 * "Nog selder over na de soep?": fresh products bought (checked "buy") for a planned meal from
 * today on, against every other recipe (`leftoverHint`).
 */
function leftover(db: Reader, today: IsoDate, planned: MealView[], exclude: Set<number>) {
	const upcoming = planned.filter(
		(m) => m.status === 'planned' && (m.date === null || m.date >= today)
	);
	if (!upcoming.length) return null;
	const dated = activeExpiries(db);
	const bought: Bought[] = db
		.select({ mealId: mealChecks.mealId, itemId: mealChecks.itemId, itemName: items.name })
		.from(mealChecks)
		.innerJoin(items, eq(items.id, mealChecks.itemId))
		.where(
			and(
				inArray(
					mealChecks.mealId,
					upcoming.map((m) => m.id)
				),
				eq(mealChecks.decision, 'buy')
			)
		)
		.all()
		.map((b) => {
			const meal = upcoming.find((m) => m.id === b.mealId)!;
			return {
				...b,
				title: meal.title,
				date: meal.date,
				fresh: dated.has(b.itemId) || isFresh(b.itemName)
			};
		});
	if (!bought.some((b) => b.fresh)) return null;
	const uses = db
		.select({ recipeId: recipeFlat.recipeId, itemId: recipeFlat.itemId })
		.from(recipeFlat)
		.where(
			and(
				eq(recipeFlat.optional, false),
				inArray(recipeFlat.itemId, [...new Set(bought.filter((b) => b.fresh).map((b) => b.itemId))])
			)
		)
		.all();
	const made = new Map(madeHistory(db).map((h) => [h.recipeId, h.made]));
	const candidates: Candidate[] = db
		.select({ recipeId: recipes.id, name: recipes.name })
		.from(recipes)
		.where(
			and(
				isNull(recipes.archivedAt),
				inArray(recipes.id, [...new Set(uses.map((u) => u.recipeId))])
			)
		)
		.all()
		.map((r) => {
			const dates = made.get(r.recipeId) ?? [];
			return {
				...r,
				itemIds: uses.filter((u) => u.recipeId === r.recipeId).map((u) => u.itemId),
				made: dates.length,
				lastMade: dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null
			};
		});
	return leftoverHint(bought, candidates, today, exclude);
}

function nextPosition(tx: Tx, date: IsoDate, except?: number): number {
	const row = tx
		.select({ p: sql<number | null>`max(${meals.position})` })
		.from(meals)
		.where(and(eq(meals.date, date), except ? sql`${meals.id} <> ${except}` : undefined))
		.get();
	return (row?.p ?? -1) + 1;
}

/**
 * Add a meal: a recipe or free text ("Pizza-avond"). `date` null = a one-off from the add
 * sheet (checked right away, not on the week menu).
 */
export function addMeal(
	tx: Tx,
	actor: Actor,
	input: { recipeId?: number; title?: string; date: IsoDate | null }
): number {
	let title = input.title?.trim() ?? '';
	if (input.recipeId) {
		const recipe = tx
			.select({ name: recipes.name })
			.from(recipes)
			.where(and(eq(recipes.id, input.recipeId), isNull(recipes.archivedAt)))
			.get();
		if (!recipe) throw new MutationError(404, 'recipe not found');
		title = recipe.name;
	}
	if (!title) throw new MutationError(400, 'meal needs a recipe or a title');
	const mealId = tx
		.insert(meals)
		.values({
			recipeId: input.recipeId ?? null,
			title,
			date: input.date,
			position: input.date ? nextPosition(tx, input.date) : 0,
			addedBy: actor.memberId
		})
		.returning({ id: meals.id })
		.get().id;
	logEvent(tx, actor, 'meal_added', {
		mealId,
		payload: { recipeId: input.recipeId ?? null, title, date: input.date }
	});
	return mealId;
}

function getMeal(tx: Tx, mealId: number) {
	const meal = tx.select().from(meals).where(eq(meals.id, mealId)).get();
	if (!meal) throw new MutationError(404, 'meal not found');
	return meal;
}

/** Drag to another day (or within a day). Without a position it goes to the end of the day. */
export function moveMeal(tx: Tx, actor: Actor, mealId: number, date: IsoDate, position?: number) {
	const meal = getMeal(tx, mealId);
	const pos = position ?? nextPosition(tx, date, mealId);
	if (position !== undefined) {
		// make room: shift later meals on that day down
		tx.update(meals)
			.set({ position: sql`${meals.position} + 1` })
			.where(and(eq(meals.date, date), gte(meals.position, pos), sql`${meals.id} <> ${mealId}`))
			.run();
	}
	tx.update(meals).set({ date, position: pos }).where(eq(meals.id, mealId)).run();
	logEvent(tx, actor, 'meal_moved', {
		mealId,
		payload: { from: meal.date, to: date, position: pos }
	});
}

/** ✓ Gemaakt / ✕ Niet gemaakt (or back to planned). */
export function markMeal(
	tx: Tx,
	actor: Actor,
	mealId: number,
	status: 'planned' | 'made' | 'skipped'
) {
	const meal = getMeal(tx, mealId);
	if (meal.status === status) return;
	tx.update(meals)
		.set({ status, statusAt: status === 'planned' ? null : new Date().toISOString() })
		.where(eq(meals.id, mealId))
		.run();
	if (status !== 'planned') clearExpiriesForMeal(tx, mealId);
	logEvent(tx, actor, 'meal_marked', { mealId, payload: { status, from: meal.status } });
}

/**
 * Give a free-text meal a recipe. The meal keeps its day, position and who added it, and takes
 * the recipe's name; its ingredients then wait on the check screen like any new meal.
 */
export function linkMealRecipe(tx: Tx, actor: Actor, mealId: number, recipeId: number) {
	const meal = getMeal(tx, mealId);
	if (meal.recipeId === recipeId) return;
	if (meal.recipeId) throw new MutationError(409, 'meal already has a recipe');
	const recipe = tx
		.select({ name: recipes.name })
		.from(recipes)
		.where(and(eq(recipes.id, recipeId), isNull(recipes.archivedAt)))
		.get();
	if (!recipe) throw new MutationError(404, 'recipe not found');
	tx.update(meals).set({ recipeId, title: recipe.name }).where(eq(meals.id, mealId)).run();
	logEvent(tx, actor, 'meal_recipe_linked', {
		mealId,
		payload: { recipeId, from: meal.title, title: recipe.name }
	});
}

/**
 * Take a meal off the menu. Its check decisions go too; list entries stay, and so do dates set
 * for it (the product is still in the fridge), no longer tied to the meal.
 */
export function removeMeal(tx: Tx, actor: Actor, mealId: number) {
	const meal = tx.select().from(meals).where(eq(meals.id, mealId)).get();
	if (!meal) return;
	tx.delete(mealChecks).where(eq(mealChecks.mealId, mealId)).run();
	tx.update(expiries).set({ mealId: null }).where(eq(expiries.mealId, mealId)).run();
	// entries it put on the list stay, now as added by whoever added them
	tx.update(entrySources).set({ mealId: null }).where(eq(entrySources.mealId, mealId)).run();
	tx.delete(meals).where(eq(meals.id, mealId)).run();
	logEvent(tx, actor, 'meal_marked', {
		mealId,
		payload: { status: 'removed', title: meal.title, date: meal.date }
	});
}

/** The note on a day ("Grandma visits"), replacing the one there; empty clears it. */
export function setDayNote(tx: Tx, actor: Actor, date: IsoDate, note: string | null) {
	const from =
		tx.select({ note: dayNotes.note }).from(dayNotes).where(eq(dayNotes.date, date)).get()?.note ??
		null;
	const text = note?.trim() || null;
	if (from === text) return;
	if (text) {
		const values = { note: text, memberId: actor.memberId, updatedAt: new Date().toISOString() };
		tx.insert(dayNotes)
			.values({ date, ...values })
			.onConflictDoUpdate({ target: dayNotes.date, set: values })
			.run();
	} else tx.delete(dayNotes).where(eq(dayNotes.date, date)).run();
	logEvent(tx, actor, 'day_note_set', { payload: { date, note: text, from } });
}

/** The family's free note on the week menu, with who wrote it last and when. */
export function getFamilyNote(db: Reader): WeekView['familyNote'] {
	const row = db
		.select({
			text: familyNote.note,
			byId: familyNote.memberId,
			by: members.name,
			at: familyNote.updatedAt
		})
		.from(familyNote)
		.leftJoin(members, eq(members.id, familyNote.memberId))
		.where(eq(familyNote.id, FAMILY_NOTE_ID))
		.get();
	return row ?? null;
}

const FAMILY_NOTE_ID = 1;

/** The family's free note on the week menu, replacing the one there; empty clears it. */
export function setFamilyNote(tx: Tx, actor: Actor, note: string | null) {
	const from =
		tx
			.select({ note: familyNote.note })
			.from(familyNote)
			.where(eq(familyNote.id, FAMILY_NOTE_ID))
			.get()?.note ?? null;
	// trailing spaces only: leading ones can be a list's indent
	const text = note?.trimEnd().replace(/^\s*\n/, '') || null;
	if (from === text) return;
	if (text) {
		const values = { note: text, memberId: actor.memberId, updatedAt: new Date().toISOString() };
		tx.insert(familyNote)
			.values({ id: FAMILY_NOTE_ID, ...values })
			.onConflictDoUpdate({ target: familyNote.id, set: values })
			.run();
	} else tx.delete(familyNote).where(eq(familyNote.id, FAMILY_NOTE_ID)).run();
	logEvent(tx, actor, 'family_note_set', { payload: { note: text, from } });
}

/** Ingredients of a meal (for the meal sheet). */
export function mealIngredients(db: Reader, mealIds: number[]) {
	if (!mealIds.length) return [];
	return db
		.select({ mealId: meals.id, itemId: recipeFlat.itemId })
		.from(meals)
		.innerJoin(recipeFlat, eq(recipeFlat.recipeId, meals.recipeId))
		.where(inArray(meals.id, mealIds))
		.all();
}

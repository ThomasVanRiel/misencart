/**
 * Week menu, dates and the (read-only) check. Adding a meal never puts its ingredients on the
 * list: the meal stays pending check, and a person goes through the check screen in the app.
 */
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { normalizeName } from '../../../normalize';
import { MAX_DAY_NOTE_LENGTH, MAX_FAMILY_NOTE_LENGTH } from '../../../mutations';
import { createIndex, editDistance } from '../../../search';
import type { MealView } from '../../../types';
import type { Db } from '../../db/client';
import { recipes } from '../../db/schema';
import { getCheckView } from '../../recipes/check';
import { listRecipes } from '../../recipes/recipes';
import { stem } from './list';
import { getWeekView } from '../../week/week';
import { amountText } from '../format';
import { AF, F, isoDate, listByKind, mutate, requestId, RF, tool, ToolError } from '../tool';

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const weekday = (date: string) => DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];

function meal(m: MealView) {
	return {
		meal_id: m.id,
		title: m.title,
		recipe_id: m.recipeId ?? undefined,
		status: m.status,
		added_by: m.addedBy ?? undefined,
		ingredients_to_check: m.toCheck || undefined,
		expiry: m.expiry
			? {
					product: m.expiry.itemName,
					date: m.expiry.date,
					kind: m.expiry.kind,
					after_use_by: m.expiry.late || undefined
				}
			: undefined
	};
}

const getWeek = tool({
	name: 'get_week',
	scopes: RF,
	title: 'Get the week menu',
	description:
		'The meals planned per day for a week (Monday to Sunday): title, recipe, made / skipped / planned, how many ingredients still need checking, and the most urgent ingredient date; plus the family\'s note on a day ("Grandma visits"), worth weighing when planning that day. Also meals from earlier weeks that were never marked ("carry_over"), and the family\'s free note on the week menu ("family_note", markdown: what still needs planning, messages between family members).',
	input: {
		date: isoDate.optional().describe('Any day in the week (YYYY-MM-DD); default this week')
	},
	write: false,
	run(ctx, { date }) {
		const today = ctx.today();
		const view = getWeekView(ctx.db, date ?? today);
		return {
			today,
			week: view.week,
			days: view.days.map((d) => ({
				date: d.date,
				day: weekday(d.date),
				note: d.note ?? undefined,
				meals: d.meals.map(meal)
			})),
			carry_over: view.carryOver.map(meal),
			family_note: view.familyNote
				? { text: view.familyNote.text, by: view.familyNote.by, at: view.familyNote.at }
				: undefined
		};
	}
});

const suggestMeals = tool({
	name: 'suggest_meals',
	scopes: RF,
	title: 'Not made for a while',
	description: [
		'Recipes the family has made before but not for a while ("Not made in a while" in the app), best first, excluding recipes already planned. Good candidates for "plan meals we haven\'t had in a while".',
		'`reason`: "season" (made around this time of year before), "rhythm" (late against how often it is usually made, `every_weeks`) or "weeks" (just a while ago). `usual_weekday` (0 = Sunday) is the day it is usually made, if clear: prefer it when planning. `leftover` is at most one recipe using a fresh product already bought for a planned meal ("Celery left over after the soup?").'
	].join('\n\n'),
	input: {},
	write: false,
	run(ctx) {
		const view = getWeekView(ctx.db, ctx.today());
		return {
			suggestions: view.suggestions.map((s) => ({
				recipe_id: s.recipeId,
				name: s.name,
				weeks_ago: s.weeks,
				reason: s.reason.kind,
				every_weeks: s.reason.kind === 'rhythm' ? s.reason.every : undefined,
				usual_weekday: s.usualDay ?? undefined
			})),
			leftover: view.leftover
				? {
						recipe_id: view.leftover.recipe.id,
						name: view.leftover.recipe.name,
						products: view.leftover.items,
						bought_for_meal: view.leftover.meal.title,
						meal_date: view.leftover.meal.date
					}
				: undefined
		};
	}
});

/**
 * Recipes a meal title probably means when it isn't exactly a recipe's name: "lasagne" for
 * "Lasagne bolognese", "kipcurry met rijst" for "Kipcurry", "currys" for "Curry".
 */
export function recipeCandidates(db: Db, title: string): { recipe_id: number; name: string }[] {
	const all = listRecipes(db).map((r) => ({ ...r, aliases: [] as string[] }));
	const q = normalizeName(title);
	const found = createIndex(all)
		.search(title, 5)
		.filter((r) => r.kind !== 'subsequence')
		.map((r) => r.item);
	for (const r of all) {
		const n = normalizeName(r.name);
		const near =
			(n.length >= 4 && q.includes(n)) ||
			stem(n) === stem(q) ||
			(q.length >= 5 && editDistance(stem(q), stem(n), 1) <= 1);
		if (near && !found.includes(r)) found.push(r);
	}
	return found.slice(0, 5).map((r) => ({ recipe_id: r.id, name: r.name }));
}

const addMeal = tool({
	name: 'add_meal',
	scopes: AF,
	title: 'Plan a meal',
	description: [
		'Put a meal on a day of the week menu: a recipe (recipe_id from list_recipes or save_recipe, or its exact name as title) or free text ("Pizza-avond", "Restjes").',
		'Only a meal linked to a recipe has ingredients to check. A title that only resembles recipe names is not planned: you get the candidates back; call again with the right recipe_id, or with free_text=true for a meal without a recipe.',
		'This does NOT put the ingredients on the shopping list. A recipe meal waits until someone in the family checks its ingredients in the app ("Nakijken"); the app reminds them. Do not add the ingredients with add_items either.'
	].join('\n\n'),
	input: {
		date: isoDate.describe('The day (YYYY-MM-DD)'),
		recipe_id: z.number().int().positive().optional(),
		title: z
			.string()
			.min(1)
			.max(80)
			.optional()
			.describe('Free text, or a recipe name (an exact recipe name links the recipe)'),
		free_text: z
			.boolean()
			.default(false)
			.describe('Plan the title as a meal without a recipe, even if it resembles a recipe'),
		request_id: requestId
	},
	write: true,
	run(ctx, { date, recipe_id, title, free_text, request_id }) {
		if (!recipe_id && !title) throw new ToolError('give recipe_id or title');
		let recipeId = recipe_id;
		if (!recipeId && title) {
			recipeId = ctx.db
				.select({ id: recipes.id })
				.from(recipes)
				.where(and(eq(recipes.normalizedName, normalizeName(title)), isNull(recipes.archivedAt)))
				.get()?.id;
			if (!recipeId && !free_text) {
				const candidates = recipeCandidates(ctx.db, title);
				if (candidates.length)
					return {
						status: 'needs_choice',
						title,
						candidates,
						note: 'Not planned: this resembles existing recipes. Call add_meal again with the recipe_id the user meant, or with free_text=true for a meal without a recipe.'
					};
			}
		}
		const r = mutate(
			ctx,
			{ type: 'plan_meal', recipeId, title: recipeId ? undefined : title, date },
			request_id ? `add_meal:${request_id}` : undefined
		) as { mealId: number };
		return {
			status: 'planned',
			meal_id: r.mealId,
			date,
			day: weekday(date),
			recipe_id: recipeId,
			note: recipeId
				? 'Planned. Its ingredients are not on the list yet: someone in the family checks them in the app (Nakijken).'
				: 'Planned as free text: no recipe is linked, so there are no ingredients to check or buy for it. link_meal_recipe can give it a recipe later.'
		};
	}
});

const mealId = z.number().int().positive().describe('meal_id from get_week');

const moveMeal = tool({
	name: 'move_meal',
	scopes: F,
	title: 'Move a meal',
	description: 'Move a meal to another day (it goes last on that day).',
	input: { meal_id: mealId, date: isoDate },
	write: true,
	run(ctx, { meal_id, date }) {
		mutate(ctx, { type: 'move_meal', mealId: meal_id, date });
		return { meal_id, date, day: weekday(date) };
	}
});

const markMeal = tool({
	name: 'mark_meal',
	scopes: F,
	title: 'Mark a meal made or not made',
	description:
		'Mark a meal as made, skipped (not made), or back to planned. Made meals feed "not made for a while".',
	input: { meal_id: mealId, status: z.enum(['made', 'skipped', 'planned']) },
	write: true,
	run(ctx, { meal_id, status }) {
		mutate(ctx, { type: 'mark_meal', mealId: meal_id, status });
		return { meal_id, status };
	}
});

const linkMealRecipe = tool({
	name: 'link_meal_recipe',
	scopes: F,
	title: 'Give a free-text meal a recipe',
	description: [
		'Link one of the recipes to a meal planned as free text ("Pizza night" → the recipe "Pizza margherita"). The meal keeps its day and who added it, and takes the recipe\'s name. Give recipe_id (from list_recipes or save_recipe) or the recipe\'s name; a name that only resembles recipes returns candidates instead.',
		"A meal that already has a recipe can't get another one (remove it and plan again).",
		'This does NOT put the ingredients on the shopping list: the meal now waits until someone in the family checks them in the app ("Nakijken"). Do not add them with add_items.'
	].join('\n\n'),
	input: {
		meal_id: mealId,
		recipe_id: z.number().int().positive().optional(),
		recipe: z.string().min(1).max(80).optional().describe("The recipe's name, instead of recipe_id")
	},
	write: true,
	run(ctx, { meal_id, recipe_id, recipe }) {
		if (!recipe_id && !recipe) throw new ToolError('give recipe_id or recipe');
		let recipeId = recipe_id;
		if (!recipeId && recipe) {
			recipeId = ctx.db
				.select({ id: recipes.id })
				.from(recipes)
				.where(and(eq(recipes.normalizedName, normalizeName(recipe)), isNull(recipes.archivedAt)))
				.get()?.id;
			if (!recipeId) {
				const candidates = recipeCandidates(ctx.db, recipe);
				if (!candidates.length)
					throw new ToolError(
						`no recipe like "${recipe}": save it first with save_recipe, or pick one from list_recipes`
					);
				return {
					status: 'needs_choice',
					recipe,
					candidates,
					note: 'Not linked: call link_meal_recipe again with the recipe_id the user meant.'
				};
			}
		}
		mutate(ctx, { type: 'link_meal_recipe', mealId: meal_id, recipeId: recipeId! });
		const linked = getWeekView(ctx.db, ctx.today());
		const m = [...linked.days.flatMap((d) => d.meals), ...linked.carryOver].find(
			(x) => x.id === meal_id
		);
		return {
			status: 'linked',
			meal_id,
			recipe_id: recipeId,
			title: m?.title,
			ingredients_to_check: m?.toCheck || undefined,
			note: 'Its ingredients are not on the list yet: someone in the family checks them in the app (Nakijken).'
		};
	}
});

const removeMeal = tool({
	name: 'remove_meal',
	scopes: F,
	title: 'Remove a meal',
	description:
		'Take a meal off the week menu. Products already on the shopping list for it stay there.',
	input: { meal_id: mealId },
	write: true,
	run(ctx, { meal_id }) {
		mutate(ctx, { type: 'remove_meal', mealId: meal_id });
		return { removed: meal_id };
	}
});

const setDayNote = tool({
	name: 'set_day_note',
	scopes: F,
	title: 'Note on a day',
	description:
		'Put a short note on a day of the week menu, for something that is not a meal ("Grandma visits", "Christmas party"). A day has one note: this replaces it, so to add to a note, read it with get_week first and send the whole text. An empty note clears it. The day stays free for a meal.',
	input: {
		date: isoDate.describe('The day (YYYY-MM-DD)'),
		note: z.string().max(MAX_DAY_NOTE_LENGTH).describe('The whole note; empty clears it')
	},
	write: true,
	run(ctx, { date, note }) {
		mutate(ctx, { type: 'set_day_note', date, note });
		return { date, day: weekday(date), note: note.trim() || null };
	}
});

const setFamilyNote = tool({
	name: 'set_family_note',
	scopes: F,
	title: 'Family note on the week menu',
	description:
		'Replace the family\'s free note on the week menu, shown to everyone under the meals: what still needs planning ("Who picks Friday\'s meal?"), plans for a party, a to-do list. Markdown subset: # heading, **bold**, *italic*, ~~struck~~, "- " lists, "- [ ] " / "- [x] " to-dos, links. It is one shared text that family members write in too: read it with get_week first and send the whole text, keeping what is there unless asked to change it. An empty note clears it.',
	input: {
		note: z.string().max(MAX_FAMILY_NOTE_LENGTH).describe('The whole note; empty clears it')
	},
	write: true,
	run(ctx, { note }) {
		mutate(ctx, { type: 'set_family_note', note });
		return { note: note.trim() ? note.trimEnd() : null };
	}
});

const getExpiring = tool({
	name: 'get_expiring',
	scopes: RF,
	title: 'Dates and meals to move',
	description:
		'Products with a date set this week (use_by or best_before), soonest first, planned meals whose ingredient expires before the meal\'s day, and a suggested move ("Tacos to Wednesday?"). Use move_meal to act on it.',
	input: {},
	write: false,
	run(ctx) {
		const today = ctx.today();
		const view = getWeekView(ctx.db, today);
		const late = [...view.days.flatMap((d) => d.meals), ...view.carryOver].filter(
			(m) => m.status === 'planned' && m.expiry?.late
		);
		return {
			today,
			products: view.perishables.map((p) => ({
				product: p.name,
				date: p.date,
				kind: p.kind,
				days_left: Math.round((Date.parse(p.date) - Date.parse(today)) / 86_400_000)
			})),
			late_meals: late.map((m) => ({
				meal_id: m.id,
				title: m.title,
				date: m.date,
				product: m.expiry!.itemName,
				use_by: m.expiry!.date
			})),
			suggested_move: view.moveSuggestion
				? {
						meal_id: view.moveSuggestion.mealId,
						title: view.moveSuggestion.title,
						because_of: view.moveSuggestion.itemName,
						to_date: view.moveSuggestion.date,
						to_day: weekday(view.moveSuggestion.date)
					}
				: null
		};
	}
});

const getCheck = tool({
	name: 'get_check',
	scopes: RF,
	title: 'Meals waiting for the ingredient check',
	description:
		'Read-only: planned meals whose ingredients nobody has checked yet, and what is likely needed ("to_buy") or probably in the house ("probably_have"). Only a person can apply the check, in the app (it asks what is in the cupboard). Tell the user to open "Nakijken" in the app; do not add these with add_items.',
	input: {},
	write: false,
	run(ctx) {
		const weekly = listByKind(ctx.db, 'weekly');
		const view = getCheckView(ctx.db, weekly.id);
		const line = (l: (typeof view.lines)[number]) => ({
			product: l.name,
			amount: amountText(l.qty),
			for_meals: l.meals
		});
		return {
			meals: view.meals.map((m) => ({ meal_id: m.id, title: m.title, added_by: m.addedBy })),
			to_buy: view.lines.filter((l) => l.decision === 'buy').map(line),
			probably_have: view.lines.filter((l) => l.decision === 'have').map(line),
			already_on_list: view.onList.map((o) => ({
				product: o.name,
				amount_on_list: amountText(o.listQty),
				for_meals: o.meals
			})),
			note: view.meals.length
				? 'Someone in the family needs to check these in the app (Nakijken) before shopping.'
				: 'Nothing to check.'
		};
	}
});

export const weekTools = [
	getWeek,
	suggestMeals,
	addMeal,
	moveMeal,
	markMeal,
	linkMealRecipe,
	removeMeal,
	setDayNote,
	setFamilyNote,
	getExpiring,
	getCheck
];

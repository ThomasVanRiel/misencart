/** Recipe editor payloads, shared by the editor and POST /api/recipes. */
import { MAX_NAME_LENGTH } from './mutations';
import { isQty, type Qty } from './quantity';

export interface ItemLineInput {
	item: { id: number } | { name: string };
	qty: Qty;
	optional: boolean;
}

/** A sub-recipe line: "bolognese ×1" in a lasagne. */
export interface RecipeLineInput {
	recipe: { id: number };
	/** scales the sub-recipe's amounts */
	multiplier: number;
	optional: boolean;
}

export type IngredientInput = ItemLineInput | RecipeLineInput;

export const isRecipeLine = (line: IngredientInput): line is RecipeLineInput => 'recipe' in line;

/** Choices of the recipe time filter ("Hoogstens 30 min"), in minutes. */
export const TIME_FILTERS = [15, 30, 45, 60, 90] as const;

/** Orders of the Recepten tab; `usual` keeps the server's (often picked first, then name). */
export const RECIPE_SORTS = ['usual', 'name', 'time', 'lastMade', 'stars'] as const;
export type RecipeSort = (typeof RECIPE_SORTS)[number];
export const isRecipeSort = (v: unknown): v is RecipeSort =>
	(RECIPE_SORTS as readonly unknown[]).includes(v);

interface Sortable {
	name: string;
	minutes: number | null;
	lastMade: string | null;
	stars: number | null;
}

/**
 * Recipes in the chosen order, ties by name: `name` A–Z, `time` quickest first, `lastMade` most
 * recent first, `stars` most stars first. Recipes without a time, never made or without stars go
 * last. `usual` keeps the given order.
 */
export function sortRecipes<T extends Sortable>(
	recipes: T[],
	sort: RecipeSort,
	locale: string
): T[] {
	if (sort === 'usual') return recipes;
	const byName = (a: T, b: T) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' });
	const missingLast = <V>(a: V | null, b: V | null, cmp: (x: V, y: V) => number) =>
		a === null ? (b === null ? 0 : 1) : b === null ? -1 : cmp(a, b);
	const cmp = {
		name: () => 0,
		time: (a: T, b: T) => missingLast(a.minutes, b.minutes, (x, y) => x - y),
		lastMade: (a: T, b: T) => missingLast(a.lastMade, b.lastMade, (x, y) => y.localeCompare(x)),
		stars: (a: T, b: T) => missingLast(a.stars, b.stars, (x, y) => y - x)
	}[sort];
	return [...recipes].sort((a, b) => cmp(a, b) || byName(a, b));
}

/** Shared with every family and on the public page; `author` is free text ("door Lies"). */
export interface ShareInput {
	author: string | null;
}

export interface RecipeInput {
	id?: number;
	name: string;
	servings: number | null;
	/** total time in minutes, optional */
	minutes?: number | null;
	instructions: string | null;
	ingredients: IngredientInput[];
	/** undefined: leave sharing as it is; null: stop sharing; object: share (again) */
	share?: ShareInput | null;
	/** pasted recipe, kept as-is for cooking (import only) */
	originalText?: string | null;
	/** import confirmations: which pasted line and English name became ingredient `index` */
	imports?: { index: number; source: string; english: string }[];
}

export const MAX_INGREDIENTS = 100;
export const MAX_INSTRUCTIONS = 50_000;
export const MAX_MINUTES = 7 * 24 * 60;
export const MAX_MULTIPLIER = 20;
export const MAX_AUTHOR_LENGTH = 60;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isId = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

export function parseRecipeInput(raw: unknown): RecipeInput | string {
	if (!isObj(raw)) return 'not an object';
	if (raw.id !== undefined && !isId(raw.id)) return 'invalid id';
	if (typeof raw.name !== 'string' || !raw.name.trim() || raw.name.length > MAX_NAME_LENGTH)
		return 'invalid name';
	if (
		raw.servings !== null &&
		!(
			Number.isSafeInteger(raw.servings) &&
			(raw.servings as number) > 0 &&
			(raw.servings as number) <= 100
		)
	)
		return 'invalid servings';
	if (
		raw.instructions !== null &&
		(typeof raw.instructions !== 'string' || raw.instructions.length > MAX_INSTRUCTIONS)
	)
		return 'invalid instructions';
	if (!Array.isArray(raw.ingredients) || raw.ingredients.length > MAX_INGREDIENTS)
		return 'invalid ingredients';

	const ingredients: IngredientInput[] = [];
	for (const ing of raw.ingredients as unknown[]) {
		if (isObj(ing) && isObj(ing.recipe)) {
			const m = ing.multiplier;
			if (
				!isId(ing.recipe.id) ||
				typeof m !== 'number' ||
				!Number.isFinite(m) ||
				m <= 0 ||
				m > MAX_MULTIPLIER ||
				typeof ing.optional !== 'boolean'
			)
				return 'invalid sub-recipe';
			ingredients.push({ recipe: { id: ing.recipe.id }, multiplier: m, optional: ing.optional });
			continue;
		}
		if (!isObj(ing) || !isQty(ing.qty) || typeof ing.optional !== 'boolean')
			return 'invalid ingredient';
		const item = ing.item;
		if (isObj(item) && isId(item.id))
			ingredients.push({ item: { id: item.id }, qty: ing.qty, optional: ing.optional });
		else if (
			isObj(item) &&
			typeof item.name === 'string' &&
			item.name.trim() &&
			item.name.length <= MAX_NAME_LENGTH
		)
			ingredients.push({ item: { name: item.name }, qty: ing.qty, optional: ing.optional });
		else return 'invalid ingredient';
	}

	if (
		raw.originalText !== undefined &&
		raw.originalText !== null &&
		(typeof raw.originalText !== 'string' || raw.originalText.length > MAX_INSTRUCTIONS * 2)
	)
		return 'invalid originalText';
	const imports: NonNullable<RecipeInput['imports']> = [];
	if (raw.imports !== undefined) {
		if (!Array.isArray(raw.imports) || raw.imports.length > MAX_INGREDIENTS)
			return 'invalid imports';
		for (const imp of raw.imports as unknown[]) {
			if (
				!isObj(imp) ||
				!Number.isSafeInteger(imp.index) ||
				(imp.index as number) < 0 ||
				(imp.index as number) >= ingredients.length ||
				typeof imp.source !== 'string' ||
				imp.source.length > 300 ||
				typeof imp.english !== 'string' ||
				imp.english.length > MAX_NAME_LENGTH
			)
				return 'invalid import';
			imports.push({ index: imp.index as number, source: imp.source, english: imp.english });
		}
	}

	if (
		raw.minutes !== undefined &&
		raw.minutes !== null &&
		!(
			Number.isSafeInteger(raw.minutes) &&
			(raw.minutes as number) > 0 &&
			(raw.minutes as number) <= MAX_MINUTES
		)
	)
		return 'invalid minutes';
	let share: RecipeInput['share'];
	if (raw.share === null) share = null;
	else if (raw.share !== undefined) {
		const author = isObj(raw.share) ? raw.share.author : undefined;
		if (author !== null && (typeof author !== 'string' || author.length > MAX_AUTHOR_LENGTH))
			return 'invalid share';
		share = { author: author?.trim() || null };
	}

	return {
		minutes: raw.minutes as number | null | undefined,
		share,
		originalText: raw.originalText ?? undefined,
		imports: imports.length ? imports : undefined,
		id: raw.id,
		name: raw.name.trim(),
		servings: raw.servings as number | null,
		instructions: raw.instructions?.trim() || null,
		ingredients
	};
}

/** Recipe editor payloads, shared by the editor and POST /api/recipes. */
import { MAX_NAME_LENGTH } from './mutations';
import { isQty, type Qty } from './quantity';

export interface IngredientInput {
	item: { id: number } | { name: string };
	qty: Qty;
	optional: boolean;
}

export interface RecipeInput {
	id?: number;
	name: string;
	servings: number | null;
	instructions: string | null;
	ingredients: IngredientInput[];
}

export const MAX_INGREDIENTS = 100;
export const MAX_INSTRUCTIONS = 50_000;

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

	return {
		id: raw.id,
		name: raw.name.trim(),
		servings: raw.servings as number | null,
		instructions: raw.instructions?.trim() || null,
		ingredients
	};
}

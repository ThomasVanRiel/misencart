import type { ImportView } from '../../types';
import { createIndex } from '../../search';
import type { Db } from '../db/client';
import { getCatalog } from '../list/queries';
import { translate } from './dictionary';
import { translateWithLlm, type LlmConfig } from './llm';
import { matchLine } from './match';
import { parseIngredient, splitRecipe } from './parse';

export const MAX_IMPORT_TEXT = 100_000;

/** Turn pasted recipe text into a confirmation view. */
export async function importRecipe(db: Db, text: string, llm?: LlmConfig): Promise<ImportView> {
	const recipe = splitRecipe(text);
	const parsed = recipe.ingredientLines.map(parseIngredient).filter((p) => p.name);
	const catalog = getCatalog(db);
	const index = createIndex(catalog);

	// Names neither the dictionary nor the household knows: ask the LLM, if configured.
	const unknown = [
		...new Set(parsed.map((p) => p.name).filter((n) => !translate(n) && !index.exact(n)))
	];
	const translations = llm ? await translateWithLlm(unknown, llm) : new Map<string, string>();

	return {
		name: recipe.name,
		instructions: recipe.instructions,
		originalText: text,
		lines: parsed.map((p) => matchLine({ parsed: p, translations }, catalog, index)),
		usedLlm: translations.size > 0
	};
}

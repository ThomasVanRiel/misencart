import type { CookLine, CookRecipe } from '../../cooking';
import { structureSource } from '../../structure';
import type { Db } from '../db/client';
import type { Tx } from '../list/mutations';
import { getRecipe } from './recipes';

/** Same bound as saving: sub-recipes deeper than this are refused there. */
const MAX_DEPTH = 6;

/**
 * A recipe for the viewer, with every sub-recipe expanded in place (archived ones too, as
 * long as a recipe still uses them). Lines keep the order of the editor.
 */
export function getCookRecipe(db: Db | Tx, id: number): CookRecipe | null {
	const build = (recipeId: number, path: number[], includeArchived: boolean): CookRecipe | null => {
		const r = getRecipe(db, recipeId, includeArchived);
		if (!r) return null;
		const lines: { position: number; line: CookLine }[] = [
			...r.ingredients.map((i) => ({
				position: i.position,
				line: {
					kind: 'item' as const,
					itemId: i.itemId,
					name: i.name,
					qty: i.qty,
					optional: i.optional
				}
			})),
			...r.components.map((c) => ({
				position: c.position,
				line: {
					kind: 'recipe' as const,
					id: c.recipeId,
					name: c.name,
					multiplier: c.multiplier,
					optional: c.optional,
					recipe:
						path.length < MAX_DEPTH && !path.includes(c.recipeId)
							? build(c.recipeId, [...path, c.recipeId], true)
							: null
				}
			}))
		];
		lines.sort((a, b) => a.position - b.position);
		const own = lines.map((l) => l.line);
		return {
			id: r.id,
			name: r.name,
			servings: r.servings,
			minutes: r.minutes,
			instructions: r.instructions,
			originalText: r.originalText,
			linked: r.linkedPublicId !== null,
			lines: own,
			structure: r.structure,
			structureStale: !!r.structure && r.structure.source !== structureSource(own, r.instructions)
		};
	};
	return build(id, [id], false);
}

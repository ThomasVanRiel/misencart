/**
 * Saving a recipe's structure (M14, written by an assistant through MCP) and telling whether
 * it still matches the recipe.
 */
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { structureSource, validateStructure, type RecipeStructure } from '../../structure';
import type { Db } from '../db/client';
import { recipes } from '../db/schema';
import { logEvent, MutationError, type Actor, type Tx } from '../list/mutations';
import { getRecipe, type RecipeDetail } from './recipes';

export type StructureStatus = 'none' | 'current' | 'stale';

/** The recipe's own lines in order, as refs number them ("L1"…). */
function ownLines(r: RecipeDetail) {
	return [
		...r.ingredients.map((i) => ({
			position: i.position,
			line: { kind: 'item' as const, itemId: i.itemId }
		})),
		...r.components.map((c) => ({
			position: c.position,
			line: { kind: 'recipe' as const, id: c.recipeId }
		}))
	]
		.sort((a, b) => a.position - b.position)
		.map((l) => l.line);
}

export function currentSource(r: RecipeDetail): string {
	return structureSource(ownLines(r), r.instructions);
}

export function structureStatus(r: RecipeDetail): StructureStatus {
	if (!r.structure) return 'none';
	return r.structure.source === currentSource(r) ? 'current' : 'stale';
}

/** Status per recipe that has a structure; the others are "none". */
export function structureStatuses(db: Db): Map<number, StructureStatus> {
	const ids = db
		.select({ id: recipes.id })
		.from(recipes)
		.where(and(isNotNull(recipes.structure), isNull(recipes.archivedAt)))
		.all();
	const out = new Map<number, StructureStatus>();
	for (const { id } of ids) {
		const r = getRecipe(db, id);
		if (r) out.set(id, structureStatus(r));
	}
	return out;
}

/**
 * A linked recipe takes its author's structure: checked again against this family's lines
 * (same order as the shared lines, so refs carry over) and fingerprinted for them. Anything
 * that doesn't fit is dropped rather than stored half.
 */
export function adoptStructure(tx: Tx, recipeId: number, raw: unknown): void {
	const r = getRecipe(tx, recipeId, true);
	if (!r) return;
	const checked = raw ? validateStructure(raw, ownLines(r), currentSource(r)) : null;
	const structure = checked && typeof checked !== 'string' ? checked : null;
	tx.update(recipes).set({ structure }).where(eq(recipes.id, recipeId)).run();
}

/**
 * Store (or with null, remove) a recipe's structure after checking it against the recipe's
 * current lines. Not on a recipe linked from another family: that one follows its author.
 */
export function setRecipeStructure(
	db: Db,
	actor: Actor,
	recipeId: number,
	raw: unknown
): RecipeStructure | null {
	return db.transaction((tx: Tx) => {
		const r = getRecipe(tx, recipeId);
		if (!r) throw new MutationError(404, 'recipe not found');
		if (r.linkedPublicId !== null)
			throw new MutationError(
				409,
				'this recipe is shared by another family and read-only here; its structure comes from the author'
			);
		let structure: RecipeStructure | null = null;
		if (raw !== null) {
			const checked = validateStructure(raw, ownLines(r), currentSource(r));
			if (typeof checked === 'string') throw new MutationError(400, checked);
			structure = checked;
		}
		if (!structure && !r.structure) return null;
		tx.update(recipes).set({ structure }).where(eq(recipes.id, recipeId)).run();
		logEvent(tx, actor, 'recipe_structured', {
			payload: {
				recipeId,
				parts: structure?.parts.length ?? 0,
				steps: structure?.parts.reduce((n, p) => n + p.steps.length, 0) ?? 0,
				structure,
				replaced: r.structure !== null
			}
		});
		return structure;
	});
}

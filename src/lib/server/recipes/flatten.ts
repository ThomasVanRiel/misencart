/**
 * Sub-recipes: a recipe's lines are products or other recipes ("lasagne = bolognese ×1 +
 * bechamel ×1 + lasagnevellen"). Pure functions that expand them into one line per product.
 */
import { mergeQty, scaleQty, type Qty } from '../../quantity';

/** Deeper nesting than this is ignored (and refused when saving). */
export const MAX_RECIPE_DEPTH = 5;

export type RecipePart =
	| { kind: 'item'; itemId: number; qty: Qty; optional: boolean; position: number }
	| {
			kind: 'recipe';
			componentId: number;
			multiplier: number;
			optional: boolean;
			position: number;
	  };

export interface FlatLine {
	itemId: number;
	qty: Qty;
	/** optional only when every use of the product is optional */
	optional: boolean;
	/** order of first appearance */
	position: number;
}

/**
 * Every product `rootId` needs, sub-recipes expanded and scaled. The same product from several
 * places is merged (amounts add up). A sub-recipe that leads back to a recipe already being
 * expanded is skipped, as is anything nested deeper than MAX_RECIPE_DEPTH.
 */
export function flattenRecipe(rootId: number, partsOf: (id: number) => RecipePart[]): FlatLine[] {
	const out = new Map<number, FlatLine>();
	const walk = (id: number, factor: number, optional: boolean, path: number[]) => {
		const parts = [...partsOf(id)].sort((a, b) => a.position - b.position);
		for (const part of parts) {
			if (part.kind === 'item') {
				const qty = scaleQty(part.qty, factor);
				const opt = optional || part.optional;
				const prev = out.get(part.itemId);
				if (prev) {
					prev.qty = mergeQty(prev.qty, qty);
					prev.optional &&= opt;
				} else {
					out.set(part.itemId, { itemId: part.itemId, qty, optional: opt, position: out.size });
				}
			} else if (!path.includes(part.componentId) && path.length < MAX_RECIPE_DEPTH) {
				walk(part.componentId, factor * part.multiplier, optional || part.optional, [
					...path,
					part.componentId
				]);
			}
		}
	};
	walk(rootId, 1, false, [rootId]);
	return [...out.values()];
}

/** Would giving `recipeId` these sub-recipes make a loop, or nest too deep? */
export function componentProblem(
	recipeId: number | undefined,
	componentIds: number[],
	componentsOf: (id: number) => number[]
): 'cycle' | 'depth' | null {
	const visit = (id: number, path: number[]): 'cycle' | 'depth' | null => {
		if (recipeId !== undefined && id === recipeId) return 'cycle';
		if (path.includes(id)) return 'cycle';
		if (path.length >= MAX_RECIPE_DEPTH) return 'depth';
		for (const c of componentsOf(id)) {
			const problem = visit(c, [...path, id]);
			if (problem) return problem;
		}
		return null;
	};
	for (const id of componentIds) {
		const problem = visit(id, recipeId !== undefined ? [recipeId] : []);
		if (problem) return problem;
	}
	return null;
}

/** `changed` and every recipe that uses one of them, directly or through sub-recipes. */
export function withAncestors(
	changed: number[],
	edges: { recipeId: number; componentId: number }[]
): Set<number> {
	const parents = new Map<number, number[]>();
	for (const e of edges)
		parents.set(e.componentId, [...(parents.get(e.componentId) ?? []), e.recipeId]);
	const result = new Set<number>();
	const queue = [...changed];
	while (queue.length) {
		const id = queue.pop()!;
		if (result.has(id)) continue;
		result.add(id);
		queue.push(...(parents.get(id) ?? []));
	}
	return result;
}

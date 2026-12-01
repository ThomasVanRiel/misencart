/**
 * The "Gestructureerd" variant of a recipe (M14): its structure turned into what the viewer
 * shows. Sub-recipe parts are filled from the sub-recipe's own structure, or its written method.
 * Pure; amounts are scaled for the servings on screen.
 */
import { lineQty, stepSections, type CookLine, type CookRecipe } from './cooking';
import type { Qty } from './quantity';
import { lineRef, type RecipeStructure } from './structure';

export interface StepUse {
	name: string;
	/** the amount at its first mention in the recipe; null after that, or for a sub-recipe */
	qty: Qty | null;
	prep: string | null;
	optional: boolean;
	/** a sub-recipe ("de bolognese") */
	recipe: boolean;
}

export interface StructuredStep {
	/** done-state key: `${recipeId}:${stepId}`, or the written step's key in a written section */
	key: string;
	/** the step's own id in its structure (null in a written section) */
	id: string | null;
	text: string;
	minutes: number | null;
	handsOff: boolean;
	uses: StepUse[];
}

export interface StructuredSection {
	key: string;
	name: string;
	/** from a sub-recipe without a structure: its method as written */
	written: boolean;
	steps: StructuredStep[];
}

/** The recipe's own structure if it's usable: present, and not stale unless that's allowed. */
export const usableStructure = (r: CookRecipe, allowStale = true): RecipeStructure | null =>
	r.structure && (allowStale || !r.structureStale) ? r.structure : null;

/**
 * Sections in reading order. Parts as the structure lists them; a sub-recipe part becomes that
 * sub-recipe's own sections (structured when it has a structure, else written steps).
 */
export function structuredSections(root: CookRecipe, factor: number): StructuredSection[] {
	const out: StructuredSection[] = [];
	const seen = new Set<number>();

	const walk = (recipe: CookRecipe, f: number, label: string | null) => {
		if (seen.has(recipe.id)) return;
		seen.add(recipe.id);
		const structure = usableStructure(recipe);
		if (!structure) {
			for (const s of stepSections(recipe)) {
				if (seen.has(s.recipeId) && s.recipeId !== recipe.id) continue;
				out.push({
					key: `w${s.recipeId}`,
					name: s.name,
					written: true,
					steps: s.steps.map((text, i) => ({
						key: `${s.recipeId}.${i}`,
						id: null,
						text,
						minutes: null,
						handsOff: false,
						uses: []
					}))
				});
				seen.add(s.recipeId);
			}
			return;
		}
		const lines = new Map(recipe.lines.map((l, i) => [lineRef(i), l]));
		const mentioned = new Set<string>();
		const use = (ref: string, prep: string | undefined): StepUse | null => {
			const line = lines.get(ref);
			if (!line) return null; // stale ref: the line is gone
			const first = !mentioned.has(ref);
			mentioned.add(ref);
			return {
				name: line.name,
				qty: line.kind === 'item' && first && line.qty.length ? lineQty(line.qty, f) : null,
				prep: prep ?? null,
				optional: line.optional,
				recipe: line.kind === 'recipe'
			};
		};
		const several = structure.parts.length > 1;
		for (const part of structure.parts) {
			if (part.recipe) {
				const line = lines.get(part.recipe);
				if (line?.kind === 'recipe' && line.recipe)
					walk(line.recipe, f * line.multiplier, line.recipe.name);
				continue;
			}
			out.push({
				key: `${recipe.id}:${part.id}`,
				name: label && several ? `${label} · ${part.name}` : (label ?? part.name),
				written: false,
				steps: part.steps.map((s) => ({
					key: `${recipe.id}:${s.id}`,
					id: s.id,
					text: s.text,
					minutes: s.minutes,
					handsOff: s.handsOff,
					uses: s.uses.map((u) => use(u.ref, u.prep)).filter((u): u is StepUse => !!u)
				}))
			});
		}
		// sub-recipes the structure didn't give a part of their own: their method still counts
		for (const line of recipe.lines) {
			if (line.kind === 'recipe' && line.recipe && !seen.has(line.id))
				walk(line.recipe, f * line.multiplier, line.recipe.name);
		}
	};

	walk(root, factor, null);
	return out;
}

export interface IngredientGroup {
	key: string;
	/** a part's name; null = "Overige" (lines no step uses) */
	name: string | null;
	lines: { index: number; line: CookLine; prep: string | null }[];
}

/**
 * The recipe's own lines grouped by part ("Per onderdeel"): each line once, under the first
 * part that uses it, in order of use, with its first prep. Lines nothing uses go last.
 */
export function ingredientGroups(root: CookRecipe): IngredientGroup[] {
	const structure = usableStructure(root);
	if (!structure) return [{ key: 'all', name: null, lines: root.lines.map(asLine(null)) }];
	const index = new Map(root.lines.map((_, i) => [lineRef(i), i]));
	const placed = new Set<number>();
	const groups: IngredientGroup[] = [];
	for (const part of structure.parts) {
		const refs = part.recipe
			? [{ ref: part.recipe, prep: undefined }]
			: part.steps.flatMap((s) => s.uses);
		const lines: IngredientGroup['lines'] = [];
		for (const u of refs) {
			const i = index.get(u.ref);
			if (i === undefined || placed.has(i)) continue;
			placed.add(i);
			lines.push({ index: i, line: root.lines[i], prep: u.prep ?? null });
		}
		if (lines.length) groups.push({ key: part.id, name: part.name, lines });
	}
	const rest = root.lines.map(asLine(null)).filter((l) => !placed.has(l.index));
	if (rest.length) groups.push({ key: '~rest', name: null, lines: rest });
	return groups;
}

const asLine = (prep: string | null) => (line: CookLine, index: number) => ({
	index,
	line,
	prep
});

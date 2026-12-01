/**
 * The "Gestructureerd" variant of a recipe (M14): its structure turned into what the viewer
 * shows. Sub-recipe parts are filled from the sub-recipe's own structure, or its written method.
 * Pure; amounts are scaled for the servings on screen.
 */
import { lineQty, stepSections, type CookLine, type CookRecipe } from './cooking';
import type { Qty } from './quantity';
import { dependencies, lineRef, type RecipeStructure } from './structure';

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
	/** keys of the steps this one waits for */
	deps: string[];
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
 * sub-recipe's own sections (structured when it has a structure, else written steps). Every
 * step carries the keys of the steps it waits for (`deps`), across parts and sub-recipes.
 */
export function structuredSections(root: CookRecipe, factor: number): StructuredSection[] {
	const out: StructuredSection[] = [];
	const seen = new Set<number>();

	/** Adds a recipe's sections; returns the keys of its last steps (what a parent waits for). */
	const walk = (recipe: CookRecipe, f: number, label: string | null): string[] => {
		if (seen.has(recipe.id)) return [];
		seen.add(recipe.id);
		const structure = usableStructure(recipe);
		if (!structure) return writtenSections(recipe);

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
		const key = (id: string) => `${recipe.id}:${id}`;
		/** sub-recipe part id → that sub-recipe's last steps */
		const subEnds = new Map<string, string[]>();
		const own: StructuredStep[] = [];
		const several = structure.parts.length > 1;
		for (const part of structure.parts) {
			if (part.recipe) {
				const line = lines.get(part.recipe);
				subEnds.set(
					part.id,
					line?.kind === 'recipe' && line.recipe
						? walk(line.recipe, f * line.multiplier, line.recipe.name)
						: []
				);
				continue;
			}
			const steps = part.steps.map((st) => ({
				key: key(st.id),
				id: st.id,
				text: st.text,
				minutes: st.minutes,
				handsOff: st.handsOff,
				uses: st.uses.map((u) => use(u.ref, u.prep)).filter((u): u is StepUse => !!u),
				deps: []
			}));
			own.push(...steps);
			out.push({
				key: `${recipe.id}:${part.id}`,
				name: label && several ? `${label} · ${part.name}` : (label ?? part.name),
				written: false,
				steps
			});
		}
		// sub-recipes the structure didn't give a part of their own: their method still counts
		const loose: string[] = [];
		for (const line of recipe.lines) {
			if (line.kind === 'recipe' && line.recipe && !seen.has(line.id))
				loose.push(...walk(line.recipe, f * line.multiplier, line.recipe.name));
		}

		const graph = dependencies(structure.parts);
		const resolve = (id: string) => subEnds.get(id) ?? [key(id)];
		const waitedOn = new Set<string>();
		for (const step of own) {
			step.deps = (graph.get(step.id!) ?? []).flatMap(resolve);
			for (const d of step.deps) waitedOn.add(d);
		}
		const candidates = [...own.map((st) => st.key), ...[...subEnds.values()].flat(), ...loose];
		return candidates.filter((k) => !waitedOn.has(k));
	};

	/** A recipe without a structure: its written method, sub-recipes first, each in order. */
	const writtenSections = (recipe: CookRecipe): string[] => {
		const ends: string[] = [];
		for (const sec of stepSections(recipe)) {
			if (seen.has(sec.recipeId) && sec.recipeId !== recipe.id) continue;
			seen.add(sec.recipeId);
			const ownSection = sec.recipeId === recipe.id;
			const steps = sec.steps.map((text, i) => ({
				key: `${sec.recipeId}.${i}`,
				id: null,
				text,
				minutes: null,
				handsOff: false,
				uses: [],
				// in order; the recipe's own method waits for its sub-recipes
				deps: i > 0 ? [`${sec.recipeId}.${i - 1}`] : ownSection ? [...ends] : []
			}));
			out.push({ key: `w${sec.recipeId}`, name: sec.name, written: true, steps });
			if (ownSection) ends.length = 0;
			if (steps.length) ends.push(steps[steps.length - 1].key);
		}
		return ends;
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

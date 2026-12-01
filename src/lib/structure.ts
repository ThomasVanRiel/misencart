/**
 * A recipe's structure (M14): the method as parts and steps, which ingredient lines each step
 * uses, durations, waits and what has to be done first. Written by an assistant through MCP
 * (`set_recipe_structure`), never derived; the app only renders it ("Gestructureerd").
 * Shared by server (validation) and client (viewer, timeline).
 */
import type { CookLine } from './cooking';

export const STRUCTURE_VERSION = 1;

export interface StructureUse {
	/** a line of the recipe: "L1" = its first ingredient or sub-recipe line */
	ref: string;
	/** "fijn gesneden" */
	prep?: string;
}

export interface StructureStep {
	id: string;
	text: string;
	uses: StructureUse[];
	/** how long the step takes, if known */
	minutes: number | null;
	/** waiting: simmering, baking, resting; the cook is free meanwhile */
	handsOff: boolean;
	/**
	 * Step or part ids that must be done first. null = the previous step of its part (the usual
	 * case); [] = can start right away (preheating the oven).
	 */
	after: string[] | null;
}

export interface StructurePart {
	id: string;
	name: string;
	/** a sub-recipe line ("L2"): its own structure (or written method) fills this part */
	recipe: string | null;
	steps: StructureStep[];
}

export interface RecipeStructure {
	version: typeof STRUCTURE_VERSION;
	/** fingerprint of the lines and method it was made from (`structureSource`) */
	source: string;
	parts: StructurePart[];
}

export const STRUCTURE_LIMITS = {
	parts: 12,
	steps: 80,
	usesPerStep: 20,
	text: 600,
	name: 60,
	prep: 40,
	minutes: 24 * 60
} as const;

const ID = /^[a-z0-9][a-z0-9_-]{0,39}$/i;

/** "L1", "L2"…: the recipe's own lines (ingredients and sub-recipes) in order. */
export const lineRef = (index: number) => `L${index + 1}`;

/** cyrb53: a small, stable string hash (not for security) */
function hash(text: string): string {
	let h1 = 0xdeadbeef;
	let h2 = 0x41c6ce57;
	for (let i = 0; i < text.length; i++) {
		const c = text.charCodeAt(i);
		h1 = Math.imul(h1 ^ c, 2654435761);
		h2 = Math.imul(h2 ^ c, 1597334677);
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
	return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * What a structure was made from: which product or sub-recipe each line is (amounts and
 * servings don't matter: chips scale anyway) and the method. Any other change makes it stale.
 */
export function structureSource(
	lines: ({ kind: 'item'; itemId: number } | { kind: 'recipe'; id: number })[],
	instructions: string | null
): string {
	const parts = lines.map((l) => (l.kind === 'item' ? `i${l.itemId}` : `r${l.id}`));
	const method = (instructions ?? '').replace(/\s+/g, ' ').trim();
	return hash(`${parts.join(',')}\n${method}`);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const text = (v: unknown, max: number): string | null =>
	typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null;

/**
 * Check a structure against the recipe's lines; returns the clean structure (with `source`
 * set) or what's wrong. Input uses the stored names (`handsOff`, `after`).
 */
export function validateStructure(
	raw: unknown,
	lines: Pick<CookLine, 'kind'>[],
	source: string
): RecipeStructure | string {
	const L = STRUCTURE_LIMITS;
	if (!isObj(raw) || !Array.isArray(raw.parts)) return 'expected { parts: [...] }';
	if (!raw.parts.length || raw.parts.length > L.parts) return `1 to ${L.parts} parts`;
	const refs = new Map(lines.map((l, i) => [lineRef(i), l.kind]));
	const ids = new Set<string>();
	const subRecipes = new Set<string>();
	const parts: StructurePart[] = [];
	let stepCount = 0;

	const newId = (v: unknown, what: string): string | null => {
		if (typeof v !== 'string' || !ID.test(v)) return null;
		if (ids.has(v)) throw new Error(`duplicate id "${v}" (${what})`);
		ids.add(v);
		return v;
	};

	try {
		for (const p of raw.parts) {
			if (!isObj(p)) return 'each part is an object';
			const id = newId(p.id, 'part');
			if (!id) return 'part id: letters, digits, - or _ (max 40)';
			const name = text(p.name, L.name);
			if (!name) return `part "${id}": name (max ${L.name})`;
			let recipe: string | null = null;
			if (p.recipe !== undefined && p.recipe !== null) {
				if (typeof p.recipe !== 'string' || refs.get(p.recipe) !== 'recipe')
					return `part "${id}": recipe must be the ref of a sub-recipe line`;
				if (subRecipes.has(p.recipe)) return `sub-recipe ${p.recipe} is used by two parts`;
				subRecipes.add(p.recipe);
				recipe = p.recipe;
			}
			const rawSteps = p.steps ?? [];
			if (!Array.isArray(rawSteps)) return `part "${id}": steps is a list`;
			if (recipe && rawSteps.length) return `part "${id}": a sub-recipe part has no steps`;
			if (!recipe && !rawSteps.length) return `part "${id}": no steps`;
			const steps: StructureStep[] = [];
			for (const s of rawSteps) {
				if (!isObj(s)) return 'each step is an object';
				if (++stepCount > L.steps) return `at most ${L.steps} steps`;
				const sid = newId(s.id, 'step');
				if (!sid) return `part "${id}": step id: letters, digits, - or _ (max 40)`;
				const body = text(s.text, L.text);
				if (!body) return `step "${sid}": text (max ${L.text})`;
				const rawUses = s.uses ?? [];
				if (!Array.isArray(rawUses) || rawUses.length > L.usesPerStep)
					return `step "${sid}": at most ${L.usesPerStep} uses`;
				const uses: StructureUse[] = [];
				for (const u of rawUses) {
					if (!isObj(u) || typeof u.ref !== 'string' || !refs.has(u.ref))
						return `step "${sid}": unknown ref ${isObj(u) ? String(u.ref) : ''}`;
					if (uses.some((x) => x.ref === u.ref)) continue;
					const prep = u.prep === undefined || u.prep === null ? null : text(u.prep, L.prep);
					if (u.prep && !prep) return `step "${sid}": prep (max ${L.prep})`;
					uses.push(prep ? { ref: u.ref, prep } : { ref: u.ref });
				}
				let minutes: number | null = null;
				if (s.minutes !== undefined && s.minutes !== null) {
					if (typeof s.minutes !== 'number' || !(s.minutes > 0) || s.minutes > L.minutes)
						return `step "${sid}": minutes between 0 and ${L.minutes}`;
					minutes = Math.round(s.minutes * 10) / 10;
				}
				const after = s.after ?? null;
				if (after !== null && (!Array.isArray(after) || after.some((a) => typeof a !== 'string')))
					return `step "${sid}": after is a list of ids`;
				steps.push({
					id: sid,
					text: body,
					uses,
					minutes,
					handsOff: s.handsOff === true,
					after: after === null ? null : [...new Set(after as string[])]
				});
			}
			parts.push({ id, name, recipe, steps });
		}
	} catch (e) {
		return (e as Error).message;
	}

	// every `after` points at a known step or part, and nothing waits on itself
	for (const step of parts.flatMap((p) => p.steps)) {
		for (const a of step.after ?? []) {
			if (!ids.has(a)) return `step "${step.id}": after "${a}" doesn't exist`;
			if (a === step.id) return `step "${step.id}" waits on itself`;
		}
	}
	const loop = findLoop(parts);
	if (loop) return `steps wait on each other in a loop: ${loop.join(' → ')}`;
	return { version: STRUCTURE_VERSION, source, parts };
}

/**
 * The graph over steps and sub-recipe parts: a step waits on its `after` (a part id means all
 * of that part's steps, or the sub-recipe as a whole); without one, on the step before it in
 * its part.
 */
export function dependencies(parts: StructurePart[]): Map<string, string[]> {
	const deps = new Map<string, string[]>();
	const partEnds = new Map<string, string[]>();
	for (const p of parts) {
		if (p.recipe) {
			deps.set(p.id, []);
			partEnds.set(p.id, [p.id]);
		} else
			partEnds.set(
				p.id,
				p.steps.map((s) => s.id)
			);
	}
	for (const p of parts) {
		p.steps.forEach((s, i) => {
			// no explicit order: after the previous step of the same part
			const after = s.after ?? (i > 0 ? [p.steps[i - 1].id] : []);
			const own = after.flatMap((a) => partEnds.get(a) ?? [a]);
			deps.set(
				s.id,
				[...new Set(own)].filter((d) => d !== s.id)
			);
		});
	}
	return deps;
}

function findLoop(parts: StructurePart[]): string[] | null {
	const deps = dependencies(parts);
	const state = new Map<string, 'busy' | 'done'>();
	const path: string[] = [];
	const visit = (id: string): string[] | null => {
		if (state.get(id) === 'done') return null;
		if (state.get(id) === 'busy') return [...path.slice(path.indexOf(id)), id];
		state.set(id, 'busy');
		path.push(id);
		for (const d of deps.get(id) ?? []) {
			const loop = visit(d);
			if (loop) return loop;
		}
		path.pop();
		state.set(id, 'done');
		return null;
	};
	for (const id of deps.keys()) {
		const loop = visit(id);
		if (loop) return loop;
	}
	return null;
}

/** A stored structure as read back (old or broken JSON reads as none). */
export function readStructure(value: unknown): RecipeStructure | null {
	return isObj(value) && value.version === STRUCTURE_VERSION && Array.isArray(value.parts)
		? (value as unknown as RecipeStructure)
		: null;
}

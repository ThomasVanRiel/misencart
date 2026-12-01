/**
 * The recipe viewer and cooking mode: a recipe with its sub-recipes expanded, the method split
 * into steps, durations in a step ("20 min laten sudderen") turned into timers, and amounts
 * scaled to the servings on screen. Pure functions; nothing here is stored.
 */
import { scaleQty, type Qty } from './quantity';

/** A recipe as the viewer shows it: sub-recipes carry their own lines, recursively. */
export interface CookRecipe {
	id: number;
	name: string;
	servings: number | null;
	minutes: number | null;
	instructions: string | null;
	originalText: string | null;
	/** linked to a recipe another family shares (read-only here) */
	linked: boolean;
	lines: CookLine[];
}

export type CookLine =
	| { kind: 'item'; itemId: number; name: string; qty: Qty; optional: boolean }
	| {
			kind: 'recipe';
			id: number;
			name: string;
			multiplier: number;
			optional: boolean;
			/** null when it couldn't be expanded (too deep, or a loop in old data) */
			recipe: CookRecipe | null;
	  };

// ------------------------------------------------------------------ steps

/** "1.", "2)", "Stap 3:", "Step 3", "-", "•" at the start of a line */
const MARKER = /^(?:(?:stap|step)\s*\d+\s*[:.)\-–]?|\d{1,2}\s*[.):](?!\d)|[-–•*·])\s*/i;
const HEADER =
	/^(?:bereiding|werkwijze|instructies|instructions?|method|directions?|steps?|preparation)\s*:?$/i;
/** sentence end followed by the start of a new sentence */
const SENTENCE = /(?<=[.!?])\s+(?=[\p{Lu}\d])/u;

/**
 * Split a method into steps. Numbered or bulleted lines start a step (lines without a marker
 * continue it); otherwise every line or paragraph is a step; a single paragraph is split into
 * sentences. Markers and "Bereiding:"-style headers are dropped.
 */
export function splitSteps(text: string | null | undefined): string[] {
	if (!text?.trim()) return [];
	const lines = text
		.replace(/\r\n?/g, '\n')
		.split('\n')
		.map((l) => l.trim())
		.filter((l) => !HEADER.test(l));
	const filled = lines.filter(Boolean);
	if (!filled.length) return [];

	if (filled.some((l) => MARKER.test(l))) {
		const steps: string[] = [];
		let open = false;
		for (const line of lines) {
			if (!line) {
				open = false;
				continue;
			}
			const marked = MARKER.test(line);
			const body = line.replace(MARKER, '').trim();
			if (!body) continue;
			if (marked || !open) steps.push(body);
			else steps[steps.length - 1] += ` ${body}`;
			open = true;
		}
		return steps;
	}
	if (filled.length > 1) return filled;
	return sentences(filled[0]);
}

function sentences(paragraph: string): string[] {
	const out: string[] = [];
	for (const part of paragraph.split(SENTENCE)) {
		const s = part.trim();
		if (!s) continue;
		// "Ca. 10 min." must not become its own step
		if (out.length && s.length < 12) out[out.length - 1] += ` ${s}`;
		else out.push(s);
	}
	return out;
}

/** One heading per recipe with a method: sub-recipes first (each once), the recipe itself last. */
export interface StepSection {
	recipeId: number;
	name: string;
	steps: string[];
}

export function stepSections(root: CookRecipe): StepSection[] {
	const out: StepSection[] = [];
	const seen = new Set<number>([root.id]);
	const walk = (recipe: CookRecipe) => {
		for (const line of recipe.lines) {
			if (line.kind !== 'recipe' || !line.recipe || seen.has(line.id)) continue;
			seen.add(line.id);
			walk(line.recipe);
		}
		const steps = splitSteps(recipe.instructions);
		if (steps.length) out.push({ recipeId: recipe.id, name: recipe.name, steps });
	};
	walk(root);
	return out;
}

// -------------------------------------------------------------- durations

export interface Duration {
	/** position in the step text */
	start: number;
	end: number;
	/** the text that was matched ("10-15 minuten") */
	text: string;
	/** the timer length; for a range, the shortest ("check after 10 minutes") */
	seconds: number;
}

const NUM = String.raw`(\d+(?:[.,]\d+)?(?:\s?½)?|½)`;
const RANGE_SEP = String.raw`\s*(?:-|–|—|à|tot|to|or|of)\s*`;
const UNIT = String.raw`(seconden|seconde|seconds?|secs?|sec|minuten|minuut|minutes?|mins?|uren|uur|hours?|hrs?|u|h)`;
const NOT_LETTER = String.raw`(?![\p{L}])`;
const NUMERIC = new RegExp(
	String.raw`(?<![\p{L}\d.,])${NUM}(?:${RANGE_SEP}${NUM})?\s*${UNIT}${NOT_LETTER}` +
		String.raw`(?:\s*(?:en\s+|and\s+)?(\d{1,2})\s*(minuten|minuut|minutes?|mins?)${NOT_LETTER})?`,
	'giu'
);
const WORDS: [RegExp, number][] = [
	[/anderhalf uur/iu, 90 * 60],
	[/(?:een )?half(?:\s?uur| an hour)/iu, 30 * 60],
	[/(?:een )?kwartier|(?:a )?quarter of an hour/iu, 15 * 60],
	[/(?:een|één) uur|an hour|one hour/iu, 60 * 60]
];
const WORDS_ANY = new RegExp(
	String.raw`(?<![\p{L}])(?:${WORDS.map(([re]) => re.source).join('|')})${NOT_LETTER}`,
	'giu'
);

function toNumber(text: string): number {
	const half = text.includes('½') ? 0.5 : 0;
	const digits = text.replace('½', '').trim().replace(',', '.');
	return (digits ? Number(digits) : 0) + half;
}

function unitSeconds(unit: string): number {
	const u = unit.toLowerCase();
	if (u.startsWith('s')) return 1;
	if (u.startsWith('m')) return 60;
	return 3600;
}

/** Durations in a step, in order, without overlaps. Longer than a day is not a timer. */
export function findDurations(step: string): Duration[] {
	const found: Duration[] = [];
	for (const m of step.matchAll(NUMERIC)) {
		const [text, from, , unit, extraMin] = m;
		let seconds = toNumber(from) * unitSeconds(unit);
		if (extraMin) seconds += Number(extraMin) * 60;
		if (seconds > 0 && seconds <= 86_400)
			found.push({
				start: m.index,
				end: m.index + text.length,
				text,
				seconds: Math.round(seconds)
			});
	}
	for (const m of step.matchAll(WORDS_ANY)) {
		const seconds = WORDS.find(([re]) => re.test(m[0]))![1];
		found.push({ start: m.index, end: m.index + m[0].length, text: m[0], seconds });
	}
	found.sort((a, b) => a.start - b.start || b.end - a.end);
	return found.filter((d, i) => !found.slice(0, i).some((e) => d.start < e.end));
}

/** Split a step into plain text and durations, for rendering timer buttons inline. */
export function stepParts(
	step: string
): ({ text: string } | { text: string; duration: Duration })[] {
	const parts: ({ text: string } | { text: string; duration: Duration })[] = [];
	let at = 0;
	for (const d of findDurations(step)) {
		if (d.start > at) parts.push({ text: step.slice(at, d.start) });
		parts.push({ text: d.text, duration: d });
		at = d.end;
	}
	if (at < step.length) parts.push({ text: step.slice(at) });
	return parts;
}

/** "4:05", "1:02:30" */
export function formatClock(seconds: number): string {
	const s = Math.max(0, Math.ceil(seconds));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const pad = (n: number) => String(n).padStart(2, '0');
	return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

// ---------------------------------------------------------------- scaling

/** Factor for the viewer's servings: 6 porties of a recipe for 4 → 1.5. */
export function servingsFactor(base: number | null, chosen: number | null): number {
	return base && chosen ? chosen / base : 1;
}

/** Steps for the servings stepper when a recipe has no serving count: ×½ … ×6. */
export const FACTORS = [0.5, 1, 1.5, 2, 3, 4, 5, 6];

/** A line's amount on screen: the viewer's factor times every sub-recipe factor above it. */
export function lineQty(qty: Qty, factor: number): Qty {
	return scaleQty(qty, factor);
}

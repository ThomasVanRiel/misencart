/**
 * The recipe viewer and cooking mode: a recipe with its sub-recipes expanded, the method split
 * into steps, durations in a step ("20 min laten sudderen") turned into timers, and amounts
 * scaled to the servings on screen. Pure functions; nothing here is stored.
 */
import { ALL_WORDS, alternation, NOT_LETTER_AFTER, type Words } from './i18n/words/index.ts';
import { scaleQty, type Qty } from './quantity';
import type { RecipeStructure } from './structure';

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
	/** M14: parts and steps from an assistant, if any */
	structure: RecipeStructure | null;
	/** the recipe changed since the structure was made */
	structureStale: boolean;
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

/** a sentence split after one of these ("ca. 10 min") wasn't a sentence end */
const ABBREVIATION =
	/(?:^|[^\p{L}])(?:ca|bv|bijv|ong|evt|resp|nl|vb|o\.a|approx|e\.g|i\.e|etc)\.$/iu;
const QUALIFIER = /(?:^|[^\p{L}])(?:ca|circa|ong|ongeveer|approx|about)\.?(?![\p{L}])|±/giu;

/** Only a duration, maybe with "ca." or "ongeveer": it belongs to the sentence before. */
function isDurationOnly(sentence: string): boolean {
	let rest = sentence;
	for (const d of findDurations(sentence).reverse())
		rest = rest.slice(0, d.start) + rest.slice(d.end);
	return rest !== sentence && !/\p{L}/u.test(rest.replace(QUALIFIER, ''));
}

function sentences(paragraph: string): string[] {
	const out: string[] = [];
	let carry = '';
	for (const part of paragraph.split(SENTENCE)) {
		const s = `${carry}${part.trim()}`;
		carry = '';
		if (!s) continue;
		if (ABBREVIATION.test(s)) {
			carry = `${s} `;
			continue;
		}
		// "Ca. 10 min." must not become its own step
		if (out.length && isDurationOnly(s)) out[out.length - 1] += ` ${s}`;
		else out.push(s);
	}
	if (carry.trim()) out.push(carry.trim());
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

/** "1 1/2", "1/2", "1,5", "1½", "½" */
const NUM = String.raw`((?:\d+\s+)?\d+\s?\/\s?\d+|\d+(?:[.,]\d+)?(?:\s?½)?|½)`;

function toNumber(text: string): number {
	const fraction = /^(?:(\d+)\s+)?(\d+)\s?\/\s?(\d+)$/.exec(text.trim());
	if (fraction) {
		const [, whole, top, bottom] = fraction;
		return Number(bottom) ? Number(whole ?? 0) + Number(top) / Number(bottom) : 0;
	}
	const half = text.includes('½') ? 0.5 : 0;
	const digits = text.replace('½', '').trim().replace(',', '.');
	return (digits ? Number(digits) : 0) + half;
}

const normal = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/’/g, "'");

/**
 * Finds durations in a step with the given words (seconds, minutes, hours, "een kwartier").
 * `findDurations` below reads every language.
 */
export function makeDurationFinder(words: Words): (step: string) => Duration[] {
	const { seconds, minutes, hours, phrases } = words.durations;
	const unitSeconds = new Map<string, number>([
		...seconds.map((w) => [w, 1] as const),
		...minutes.map((w) => [w, 60] as const),
		...hours.map((w) => [w, 3600] as const)
	]);
	const phraseSeconds = new Map(phrases.map(([w, n]) => [normal(w), n]));
	// hour words of one letter ("u", "h") may be followed by minutes without a space: "1u30"
	const compactHours = hours.filter((w) => w.length === 1).join('');

	const RANGE_SEP = String.raw`\s*(?:-|–|—|(?:${alternation(words.rangeWords)})${NOT_LETTER_AFTER})\s*`;
	const MINUTES = alternation(minutes);
	const UNIT = `(${alternation([...unitSeconds.keys()])})`;
	const COMPACT = compactHours
		? String.raw`(?<=[${compactHours}])(\d{2})(?![\p{L}\d])|`
		: String.raw`(?!)()|`;
	const NUMERIC = new RegExp(
		String.raw`(?<![\p{L}\d.,/])${NUM}(?:${RANGE_SEP}${NUM})?\s*${UNIT}` +
			// "1u30" / "1h30", or "1 uur en 15 minuten", "1 u 30 min"
			String.raw`(?:${COMPACT}${NOT_LETTER_AFTER}(?:\s*(?:(?:${alternation(words.and)})\s+)?(\d{1,2})\s*(?:${MINUTES})${NOT_LETTER_AFTER})?)`,
		'giu'
	);
	const PHRASES = new RegExp(
		String.raw`(?<![\p{L}])(?:${alternation(phrases.map(([w]) => w))})${NOT_LETTER_AFTER}`,
		'giu'
	);

	return (step) => {
		const found: Duration[] = [];
		for (const m of step.matchAll(NUMERIC)) {
			const [text, from, , unit, compactMin, extraMin] = m;
			let total = toNumber(from) * (unitSeconds.get(unit.toLowerCase()) ?? 0);
			if (extraMin ?? compactMin) total += Number(extraMin ?? compactMin) * 60;
			if (total > 0 && total <= 86_400)
				found.push({
					start: m.index,
					end: m.index + text.length,
					text,
					seconds: Math.round(total)
				});
		}
		for (const m of step.matchAll(PHRASES)) {
			const total = phraseSeconds.get(normal(m[0]));
			if (total)
				found.push({ start: m.index, end: m.index + m[0].length, text: m[0], seconds: total });
		}
		found.sort((a, b) => a.start - b.start || b.end - a.end);
		return found.filter((d, i) => !found.slice(0, i).some((e) => d.start < e.end));
	};
}

/** Durations in a step, in order, without overlaps. Longer than a day is not a timer. */
export const findDurations = makeDurationFinder(ALL_WORDS);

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

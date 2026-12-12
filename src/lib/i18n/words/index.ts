/**
 * The words the parsers understand, per language: units and pieces in the add sheet, amounts and
 * section headers in pasted recipes, durations in recipe steps. Every parser reads all languages
 * at once (a Dutch family pastes an English recipe; a French device types "2 boîtes"), so a word
 * must mean the same in every language that has it (words.spec.ts checks this).
 *
 * Units are stored as fixed codes (`Unit`); a language only adds words for them. What a unit
 * looks like on screen lives in the UI strings (`units` in en.ts and the others), and must be one of its words
 * here so an amount shown on screen can be edited and read back.
 */
import type { Unit } from '../../quantity.ts';
import { en } from './en.ts';
import { fr } from './fr.ts';
import { nl } from './nl.ts';

export interface Conversion {
	words: string[];
	unit: Unit;
	factor: number;
	/** shown with ± (ounces, pounds) */
	approximate?: boolean;
}

export interface Words {
	/** what people type for each unit, lowercase ("pakje", "tbsp", "c. à s.") */
	units: Record<Unit, string[]>;
	/** plain counts: "stuks", "cloves", "gousses" */
	pieces: string[];
	/** sizes before a product ("large egg"): a plain count, and dropped from the name */
	sizes: string[];
	/** numbers written out in recipes ("a", "twee", "une") */
	numbers: Record<string, number>;
	/** measures that become another unit: centiliters, ounces */
	conversions: Conversion[];
	/** cups: grams or milliliters depending on the product */
	cups: string[];
	/** "a pinch of salt": no amount */
	pinches: string[];
	/** "a bunch of coriander", "a handful of olives": one of the unit the word belongs to */
	bunches: string[];
	/** between an amount and the product: "of", "van", "de", "d'" */
	of: string[];
	/** articles dropped before a name */
	articles: string[];
	/** between the two ends of a range ("2 to 3", "10 tot 15 minuten") */
	rangeWords: string[];
	/** "and" in "1 hour and 15 minutes", "salt and pepper" */
	and: string[];
	/** marks an ingredient as optional */
	optional: string[];
	/** preparation notes, not part of the product ("finely chopped") */
	prep: string[];
	/** section headers in pasted recipes */
	headers: { ingredients: string[]; method: string[] };
	durations: {
		seconds: string[];
		minutes: string[];
		hours: string[];
		/** durations written out: "een kwartier", "half an hour" */
		phrases: [string, number][];
	};
}

export const LANGUAGES: Record<'nl' | 'en' | 'fr', Words> = { nl, en, fr };

const uniq = (list: string[]) => [...new Set(list.map((w) => w.toLowerCase()))];

/** All languages as one: lists joined, maps combined. */
export function mergeWords(...all: Words[]): Words {
	const join = <T>(pick: (w: Words) => T[]) => all.flatMap(pick);
	const units = {} as Record<Unit, string[]>;
	for (const w of all) {
		for (const [unit, list] of Object.entries(w.units) as [Unit, string[]][]) {
			units[unit] = uniq([...(units[unit] ?? []), ...list]);
		}
	}
	return {
		units,
		pieces: uniq(join((w) => w.pieces)),
		sizes: uniq(join((w) => w.sizes)),
		numbers: Object.fromEntries(all.flatMap((w) => Object.entries(w.numbers))),
		conversions: join((w) => w.conversions),
		cups: uniq(join((w) => w.cups)),
		pinches: uniq(join((w) => w.pinches)),
		bunches: uniq(join((w) => w.bunches)),
		of: uniq(join((w) => w.of)),
		articles: uniq(join((w) => w.articles)),
		rangeWords: uniq(join((w) => w.rangeWords)),
		and: uniq(join((w) => w.and)),
		optional: uniq(join((w) => w.optional)),
		prep: uniq(join((w) => w.prep)),
		headers: {
			ingredients: uniq(join((w) => w.headers.ingredients)),
			method: uniq(join((w) => w.headers.method))
		},
		durations: {
			seconds: uniq(join((w) => w.durations.seconds)),
			minutes: uniq(join((w) => w.durations.minutes)),
			hours: uniq(join((w) => w.durations.hours)),
			phrases: join((w) => w.durations.phrases)
		}
	};
}

/** What the app's parsers use: every language. */
export const ALL_WORDS: Words = mergeWords(nl, en, fr);

// --- regex helpers for the parsers ---

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Alternation of words, longest first so "pakjes" wins over "pak". Spaces match any whitespace
 * and an apostrophe matches both ' and ’.
 */
export function alternation(words: string[]): string {
	return [...new Set(words)]
		.sort((a, b) => b.length - a.length)
		.map((w) =>
			escapeRe(w)
				.replace(/ /g, String.raw`\s+`)
				.replace(/['’]/g, "['’]")
		)
		.join('|');
}

/** Not inside a word, also for accented letters (unlike \b). */
export const NOT_LETTER_BEFORE = String.raw`(?<![\p{L}\d])`;
export const NOT_LETTER_AFTER = String.raw`(?![\p{L}])`;

/**
 * Parsing pasted recipes (English, Dutch or French): split title / ingredients / method, and read
 * each ingredient line into amount, unit, name and notes. Pure functions. The words (units,
 * headers, "optional", preparation notes) come from src/lib/i18n/words/; the exports read every
 * language, `makeRecipeParser` builds one for any set of words.
 */
import {
	ALL_WORDS,
	alternation,
	NOT_LETTER_AFTER,
	NOT_LETTER_BEFORE,
	type Words
} from '../../i18n/words/index.ts';
import { UNITS, type Qty, type Unit } from '../../quantity';
import { translate } from './dictionary';

export interface ParsedRecipe {
	name: string;
	ingredientLines: string[];
	instructions: string;
}

export interface ParsedIngredient {
	/** the line as pasted */
	source: string;
	/** ingredient name without amount and notes ("basmati rice") */
	name: string;
	qty: Qty;
	/** shown as "± 200 g" when converted from cups/oz */
	approximate: boolean;
	optional: boolean;
}

const BULLET = /^\s*(?:[-*•·◦▪●○■□–]|\d+[.)](?=\s)|\[[ xX]?\])\s*/u;

/** Schema.org Recipe JSON-LD in pasted HTML/JSON, if any. */
export function fromJsonLd(text: string): ParsedRecipe | null {
	const blocks: string[] = [];
	const re = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi;
	for (let m = re.exec(text); m; m = re.exec(text)) blocks.push(m[1]);
	if (!blocks.length && /^\s*[[{]/.test(text)) blocks.push(text);

	const findRecipe = (node: unknown): Record<string, unknown> | null => {
		if (!node || typeof node !== 'object') return null;
		if (Array.isArray(node)) {
			for (const n of node) {
				const r = findRecipe(n);
				if (r) return r;
			}
			return null;
		}
		const obj = node as Record<string, unknown>;
		const type = obj['@type'];
		if (type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))) return obj;
		return findRecipe(obj['@graph']);
	};

	for (const block of blocks) {
		let data: unknown;
		try {
			data = JSON.parse(block);
		} catch {
			continue;
		}
		const recipe = findRecipe(data);
		if (!recipe) continue;
		const ingredients = Array.isArray(recipe.recipeIngredient)
			? recipe.recipeIngredient.filter((x): x is string => typeof x === 'string')
			: [];
		const steps = (value: unknown): string[] => {
			if (typeof value === 'string') return [value];
			if (Array.isArray(value)) return value.flatMap(steps);
			if (value && typeof value === 'object') {
				const v = value as Record<string, unknown>;
				if (typeof v.text === 'string') return [v.text];
				if (v.itemListElement) return steps(v.itemListElement);
			}
			return [];
		};
		return {
			name: typeof recipe.name === 'string' ? decodeEntities(recipe.name).trim() : '',
			ingredientLines: ingredients.map((l) => decodeEntities(l).trim()).filter(Boolean),
			instructions: steps(recipe.recipeInstructions)
				.map((s, i) => `${i + 1}. ${decodeEntities(s).trim()}`)
				.join('\n')
		};
	}
	return null;
}

function decodeEntities(s: string): string {
	return s
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&nbsp;/g, ' ');
}

// --- one ingredient line ---

const FRACTIONS: Record<string, number> = {
	'½': 0.5,
	'¼': 0.25,
	'¾': 0.75,
	'⅓': 1 / 3,
	'⅔': 2 / 3,
	'⅛': 0.125
};
const round = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);

type UnitRead = { unit: Unit | null; factor: number; approximate: boolean } | { cup: true };

export interface RecipeParser {
	/** Split plain pasted text (or JSON-LD) into title, ingredient lines and method. */
	splitRecipe: (text: string) => ParsedRecipe;
	parseIngredient: (source: string) => ParsedIngredient;
}

export function makeRecipeParser(words: Words): RecipeParser {
	const alt = (list: string[]) => alternation(list);
	const word = (list: string[]) =>
		String.raw`${NOT_LETTER_BEFORE}(?:${alt(list)})${NOT_LETTER_AFTER}`;
	/** "of " or "d'" */
	const OF = String.raw`(?:(?:${alt(words.of)})(?:\s+|(?<=['’])))`;
	const ONE = Object.entries(words.numbers)
		.filter(([, n]) => n === 1)
		.map(([w]) => w);

	const INGREDIENTS_HEADER = new RegExp(
		String.raw`^(?:${alt(words.headers.ingredients)})\s*:?$`,
		'iu'
	);
	const METHOD_HEADER = new RegExp(String.raw`^(?:${alt(words.headers.method)})\s*:?$`, 'iu');
	const DIGIT_START = /^\s*(?:[-*•·●–]\s*)?(?:\d|[½¼¾⅓⅔⅛])/u;
	const WORD_START = new RegExp(
		String.raw`^\s*(?:[-*•·●–]\s*)?(?:${alt([...Object.keys(words.numbers), ...words.pinches, ...words.bunches])})${NOT_LETTER_AFTER}`,
		'iu'
	);
	/** an ingredient line without headers: an amount, or a short line starting with "a", "une" */
	const startsWithAmount = (line: string) =>
		DIGIT_START.test(line) || (line.length < 60 && WORD_START.test(line));

	const OPTIONAL = new RegExp(word(words.optional), 'giu');
	const PINCH = new RegExp(
		String.raw`^(?:(?:${alt(ONE)})\s+)?(?:${alt(words.pinches)})${NOT_LETTER_AFTER}\s*${OF}?`,
		'iu'
	);
	const BUNCH = new RegExp(
		String.raw`^(?:(?:${alt(ONE)})\s+)?(?:(?:${alt(words.sizes)})\s+)?(${alt(words.bunches)})${NOT_LETTER_AFTER}\s*${OF}?`,
		'iu'
	);
	const NUMBER_WORD = new RegExp(
		String.raw`^(${alt(Object.keys(words.numbers))})${NOT_LETTER_AFTER}(.*)$`,
		'isu'
	);
	const RANGE = new RegExp(
		String.raw`^(\d+(?:[.,]\d+)?)\s*(?:-|–|(?:${alt(words.rangeWords)})${NOT_LETTER_AFTER})\s*(\d+(?:[.,]\d+)?)(.*)$`,
		'isu'
	);
	const CONTAINERS = alt([...words.units.blik, ...words.units.pot, ...words.units.pak]);
	/** "2 x 400g tins": the container counts, not its size */
	const SIZED = new RegExp(
		String.raw`^(\d+(?:[.,]\d+)?)\s*(g|ml)\s+((?:${CONTAINERS})${NOT_LETTER_AFTER})(.*)$`,
		'iu'
	);
	/** "400ml can": the number was the size; one container */
	const INNER = new RegExp(String.raw`^(g|ml)\s+((?:${CONTAINERS})${NOT_LETTER_AFTER})(.*)$`, 'iu');

	/** unit words, longest first; each ends at a non-letter and may carry a dot */
	const reads: [string, UnitRead][] = [];
	for (const c of words.conversions) {
		for (const w of c.words)
			reads.push([w, { unit: c.unit, factor: c.factor, approximate: !!c.approximate }]);
	}
	for (const w of words.cups) reads.push([w, { cup: true }]);
	for (const [unit, list] of Object.entries(words.units) as [Unit, string[]][]) {
		for (const w of list) reads.push([w, { unit, factor: 1, approximate: false }]);
	}
	for (const w of [...words.pieces, ...words.sizes]) {
		reads.push([w, { unit: null, factor: 1, approximate: false }]);
	}
	reads.sort(([a], [b]) => b.length - a.length);
	const UNIT_WORDS: [RegExp, UnitRead][] = reads.map(([w, read]) => [
		new RegExp(String.raw`^(?:${alt([w])})(?:\.|${NOT_LETTER_AFTER})`, 'iu'),
		read
	]);
	const LEADING_OF = new RegExp(String.raw`^${OF}`, 'iu');

	/** Notes that describe preparation, not the product. */
	const PREP = new RegExp(word([...words.prep, ...words.sizes]), 'giu');
	const LEADING_ARTICLE = new RegExp(
		String.raw`^(?:(?:${alt([...words.of, ...words.articles])})(?:\s+|(?<=['’])))+`,
		'iu'
	);
	const TRAILING_LINK = new RegExp(
		String.raw`${NOT_LETTER_BEFORE}(?:${alt([...words.and, ...words.rangeWords])})\s*$`,
		'iu'
	);

	/** "1 1/2", "1½", "2-3" (takes the upper bound), "0.5", "a" → number and the rest. */
	function readNumber(text: string): { value: number; rest: string } | null {
		const t = text.trim();
		let m = /^(\d+)\s+(\d+)\/(\d+)\b(.*)$/s.exec(t);
		if (m) return { value: +m[1] + +m[2] / +m[3], rest: m[4] };
		m = /^(\d+)?\s*([½¼¾⅓⅔⅛])(.*)$/su.exec(t);
		if (m) return { value: (m[1] ? +m[1] : 0) + FRACTIONS[m[2]], rest: m[3] };
		m = /^(\d+)\/(\d+)\b(.*)$/s.exec(t);
		if (m) return { value: +m[1] / +m[2], rest: m[3] };
		m = RANGE.exec(t);
		if (m) return { value: +m[2].replace(',', '.'), rest: m[3] };
		m = /^(\d+(?:[.,]\d+)?)(.*)$/s.exec(t);
		if (m) return { value: +m[1].replace(',', '.'), rest: m[2] };
		m = NUMBER_WORD.exec(t);
		if (m) return { value: words.numbers[m[1].toLowerCase()], rest: m[2] };
		return null;
	}

	/** Split plain pasted text into title, ingredient lines and method. */
	function splitRecipe(text: string): ParsedRecipe {
		const json = fromJsonLd(text);
		if (json) return json;

		const lines = text.split(/\r?\n/).map((l) => l.trim());
		const nonEmpty = lines.filter(Boolean);
		let name = '';
		const ingredientLines: string[] = [];
		const method: string[] = [];

		const ingIdx = lines.findIndex((l) => INGREDIENTS_HEADER.test(l));
		const methodIdx = lines.findIndex((l) => METHOD_HEADER.test(l));

		if (ingIdx >= 0) {
			name = lines.slice(0, ingIdx).find(Boolean) ?? '';
			const end = methodIdx > ingIdx ? methodIdx : lines.length;
			for (const l of lines.slice(ingIdx + 1, end)) {
				if (l && !/:$/.test(l)) ingredientLines.push(l.replace(BULLET, '').trim());
			}
			if (methodIdx > ingIdx) method.push(...lines.slice(methodIdx + 1).filter(Boolean));
		} else {
			// No headers: ingredient-like lines (amounts, bullets) are ingredients; the rest is method.
			const first = nonEmpty[0] ?? '';
			if (first && !startsWithAmount(first) && first.length < 80) name = first;
			for (const l of nonEmpty.slice(name ? 1 : 0)) {
				if (METHOD_HEADER.test(l)) continue;
				if (startsWithAmount(l) || (BULLET.test(l) && l.length < 100))
					ingredientLines.push(l.replace(BULLET, '').trim());
				else method.push(l);
			}
		}
		return {
			name,
			ingredientLines: ingredientLines.filter(Boolean),
			instructions: method.join('\n')
		};
	}

	function parseIngredient(source: string): ParsedIngredient {
		let text = source.replace(BULLET, '').replace(/\s+/g, ' ').trim();
		const optional = OPTIONAL.test(text);
		OPTIONAL.lastIndex = 0;

		// notes in parentheses and after a comma are preparation, not the product
		text = text.replace(/\([^)]*\)/g, ' ');
		const commaAt = text.indexOf(',');
		if (commaAt > 0) text = text.slice(0, commaAt);
		text = text.replace(OPTIONAL, ' ').trim();

		let qty: Qty = [];
		let approximate = false;
		let cupValue: number | null = null;

		// "a pinch of salt", "a small bunch of coriander": not counts
		const pinch = PINCH.exec(text);
		if (pinch) text = text.slice(pinch[0].length);
		const bunch = pinch ? null : BUNCH.exec(text);
		if (bunch) {
			const said = bunch[1].toLowerCase();
			const unit = UNITS.find((u) => words.units[u].includes(said)) ?? 'bosje';
			qty = [{ value: 1, unit }];
			text = text.slice(bunch[0].length);
		}

		const num = pinch || bunch ? null : readNumber(text);
		if (num) {
			let rest = num.rest.trim().replace(/^x\s+/i, '');
			let value = num.value;
			const sized = SIZED.exec(rest);
			const inner = INNER.exec(rest);
			if (sized) {
				rest = `${sized[3]}${sized[4]}`;
			} else if (inner) {
				value = 1;
				rest = `${inner[2]}${inner[3]}`;
			}
			let matched = false;
			for (const [re, read] of UNIT_WORDS) {
				const m = re.exec(rest);
				if (!m) continue;
				rest = rest.slice(m[0].length).trim().replace(LEADING_OF, '');
				matched = true;
				if ('cup' in read) cupValue = value;
				else {
					const v = value * read.factor;
					qty = [
						{ value: read.approximate ? round(v, read.unit === 'g' ? 5 : 1) : v, unit: read.unit }
					];
					approximate = read.approximate;
				}
				break;
			}
			if (!matched) {
				qty = [{ value, unit: null }];
				rest = rest.replace(LEADING_OF, '');
			}
			text = rest;
		}

		const name = text
			.replace(PREP, ' ')
			.replace(/\s+/g, ' ')
			.trim()
			.replace(LEADING_ARTICLE, '')
			.replace(TRAILING_LINK, '')
			.trim();

		if (cupValue !== null) {
			const entry = translate(name)?.entry;
			if (entry?.liquid || !entry?.cupGrams) {
				qty = [{ value: round(cupValue * 240, 10), unit: 'ml' }];
			} else {
				qty = [{ value: round(cupValue * entry.cupGrams, 10), unit: 'g' }];
			}
			approximate = true;
		}

		return { source, name, qty, approximate, optional };
	}

	return { splitRecipe, parseIngredient };
}

/** The app's parser: every language's words. */
export const { splitRecipe, parseIngredient } = makeRecipeParser(ALL_WORDS);

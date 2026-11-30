/**
 * Parsing pasted recipes (mostly English): split title / ingredients / method, and read each
 * ingredient line into amount, unit, name and notes. Pure functions.
 */
import type { Qty, Unit } from '../../quantity';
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

const INGREDIENTS_HEADER = /^(ingredients?|ingrediënten|you will need|what you need)\s*:?$/i;
const METHOD_HEADER =
	/^(method|instructions?|directions?|steps?|preparation|bereiding|werkwijze|how to make( it)?)\s*:?$/i;
const BULLET = /^\s*(?:[-*•·◦▪●○■□–]|\d+[.)](?=\s)|\[[ xX]?\])\s*/u;
const NUMBER_START =
	/^\s*(?:[-*•·●–]\s*)?(?:\d|[½¼¾⅓⅔⅛]|a |an |one |two |three |four |half |a few |a handful|a pinch|a small|a large|a bunch|pinch )/i;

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

/** Split plain pasted text into title, ingredient lines and method. */
export function splitRecipe(text: string): ParsedRecipe {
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
		if (first && !NUMBER_START.test(first) && first.length < 80) name = first;
		for (const l of nonEmpty.slice(name ? 1 : 0)) {
			if (METHOD_HEADER.test(l)) continue;
			if (NUMBER_START.test(l) || (BULLET.test(l) && l.length < 100))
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

// --- one ingredient line ---

const FRACTIONS: Record<string, number> = {
	'½': 0.5,
	'¼': 0.25,
	'¾': 0.75,
	'⅓': 1 / 3,
	'⅔': 2 / 3,
	'⅛': 0.125
};
const WORD_NUMBERS: Record<string, number> = {
	a: 1,
	an: 1,
	one: 1,
	two: 2,
	three: 3,
	four: 4,
	five: 5,
	six: 6,
	half: 0.5
};

/** "1 1/2", "1½", "2-3" (takes the upper bound), "0.5", "a" → number and the rest. */
function readNumber(text: string): { value: number; rest: string } | null {
	const t = text.trim();
	let m = /^(\d+)\s+(\d+)\/(\d+)\b(.*)$/s.exec(t);
	if (m) return { value: +m[1] + +m[2] / +m[3], rest: m[4] };
	m = /^(\d+)?\s*([½¼¾⅓⅔⅛])(.*)$/su.exec(t);
	if (m) return { value: (m[1] ? +m[1] : 0) + FRACTIONS[m[2]], rest: m[3] };
	m = /^(\d+)\/(\d+)\b(.*)$/s.exec(t);
	if (m) return { value: +m[1] / +m[2], rest: m[3] };
	m = /^(\d+(?:[.,]\d+)?)\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?)(.*)$/s.exec(t);
	if (m) return { value: +m[2].replace(',', '.'), rest: m[3] };
	m = /^(\d+(?:[.,]\d+)?)(.*)$/s.exec(t);
	if (m) return { value: +m[1].replace(',', '.'), rest: m[2] };
	m = /^(a|an|one|two|three|four|five|six|half)\b(.*)$/is.exec(t);
	if (m) return { value: WORD_NUMBERS[m[1].toLowerCase()], rest: m[2] };
	return null;
}

type UnitRead = { unit: Unit | null; factor: number; approximate: boolean } | { cup: true };

const UNIT_WORDS: [RegExp, UnitRead][] = [
	[/^(kg|kilos?|kilograms?)\b/i, { unit: 'kg', factor: 1, approximate: false }],
	[/^(g|gr|grams?|grammes?)\b/i, { unit: 'g', factor: 1, approximate: false }],
	[/^(ml|millilit(?:er|re)s?)\b/i, { unit: 'ml', factor: 1, approximate: false }],
	[/^(cl)\b/i, { unit: 'ml', factor: 10, approximate: false }],
	[/^(l|lit(?:er|re)s?)\b/i, { unit: 'l', factor: 1, approximate: false }],
	[/^(tbsps?|tbs|tablespoons?|el|eetlepels?)\b\.?/i, { unit: 'el', factor: 1, approximate: false }],
	[/^(tsps?|teaspoons?|tl|theelepels?)\b\.?/i, { unit: 'tl', factor: 1, approximate: false }],
	[/^(oz|ounces?)\b\.?/i, { unit: 'g', factor: 28, approximate: true }],
	[/^(lbs?|pounds?)\b\.?/i, { unit: 'g', factor: 454, approximate: true }],
	[/^(cups?)\b/i, { cup: true }],
	[/^(cans?|tins?)\b/i, { unit: 'blik', factor: 1, approximate: false }],
	[/^(jars?)\b/i, { unit: 'pot', factor: 1, approximate: false }],
	[/^(packs?|packets?|packages?)\b/i, { unit: 'pak', factor: 1, approximate: false }],
	[/^(bags?)\b/i, { unit: 'zak', factor: 1, approximate: false }],
	[
		/^(bunch(?:es)?|small bunch|large bunch|handfuls?)\b/i,
		{ unit: 'bosje', factor: 1, approximate: false }
	],
	[
		/^(cloves?|pieces?|stalks?|sprigs?|slices?|fillets?|large|medium|small)\b/i,
		{ unit: null, factor: 1, approximate: false }
	]
];

/** Notes that describe preparation, not the product. */
const PREP_WORDS =
	/\b(finely|roughly|thinly|freshly|chopped|diced|sliced|minced|grated|crushed|peeled|deseeded|halved|quartered|cubed|torn|melted|softened|beaten|drained|rinsed|trimmed|boneless|skinless|fresh|large|medium|small|ripe|to serve|to taste|for serving|for garnish|plus extra|or more)\b/gi;

const round = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);

export function parseIngredient(source: string): ParsedIngredient {
	let text = source.replace(BULLET, '').replace(/\s+/g, ' ').trim();
	const optional = /\boptional\b|\(optioneel\)/i.test(text);

	// notes in parentheses and after a comma are preparation, not the product
	text = text.replace(/\([^)]*\)/g, ' ');
	const commaAt = text.indexOf(',');
	if (commaAt > 0) text = text.slice(0, commaAt);
	text = text.replace(/\boptional\b/gi, ' ');

	let qty: Qty = [];
	let approximate = false;
	let cupValue: number | null = null;

	// "a pinch of salt", "a small bunch of coriander": not counts
	const pinch = /^(a\s+)?(pinch|dash|splash|drizzle)\s+(of\s+)?/i.exec(text);
	if (pinch) text = text.slice(pinch[0].length);
	const bunch = /^(a\s+)?(small\s+|large\s+)?(bunch|handful)\s+(of\s+)?/i.exec(text);
	if (bunch) {
		qty = [{ value: 1, unit: 'bosje' }];
		text = text.slice(bunch[0].length);
	}

	const num = pinch || bunch ? null : readNumber(text);
	if (num) {
		let rest = num.rest.trim().replace(/^x\s+/i, '');
		let value = num.value;
		// "400ml can coconut milk", "2 x 400g tins": the container counts, not its size
		const sized = /^(\d+(?:[.,]\d+)?)\s*(g|ml)\s+(cans?|tins?|jars?|packs?)\b(.*)$/i.exec(rest);
		const inner = /^(g|ml)\s+(cans?|tins?|jars?)\b(.*)$/i.exec(rest);
		if (sized) {
			rest = `${sized[3]}${sized[4]}`;
		} else if (inner) {
			// "400ml can": the number was the size; one container
			value = 1;
			rest = `${inner[2]}${inner[3]}`;
		}
		let matched = false;
		for (const [re, read] of UNIT_WORDS) {
			const m = re.exec(rest);
			if (!m) continue;
			rest = rest
				.slice(m[0].length)
				.trim()
				.replace(/^of\s+/i, '');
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
		if (!matched) qty = [{ value, unit: null }];
		text = rest;
	}

	const name = text
		.replace(PREP_WORDS, ' ')
		.replace(/\s+/g, ' ')
		.replace(/^(of|the)\s+/i, '')
		.replace(/\b(or|and|to)\s*$/i, '')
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

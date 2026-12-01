/**
 * Parsing what people type in the add sheet: one or more names, each with an optional amount.
 * "2 tomaten", "tomaten 2", "tomaten x2", "600 g kip", "melk, brood, eieren", pasted lists,
 * "2 cans of beans", "1 boîte d'ananas". The unit words come from src/lib/i18n/words/: the
 * exports below read every language; `makeLineParser` builds a parser for any set of words.
 */
import { ALL_WORDS, alternation, type Words } from './i18n/words/index.ts';
import type { Qty, Unit } from './quantity';

export interface ParsedLine {
	name: string;
	qty: Qty;
}

const NUM_RE = String.raw`\d+(?:[.,]\d+)?|\d+\/\d+|[½¼¾]`;
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

function parseNumber(text: string): number | null {
	if (text in FRACTIONS) return FRACTIONS[text];
	if (text.includes('/')) {
		const [a, b] = text.split('/').map(Number);
		return b ? a / b : null;
	}
	const n = Number(text.replace(',', '.'));
	return Number.isFinite(n) && n > 0 ? n : null;
}

/** List markers from pasted lists: "- ", "* ", "• ", "[ ] ", "☐ ", "1. ", "2) ". */
const BULLET = /^\s*(?:[-*•·◦▪–●○■□]|\[[ xX]?\]|[☐☑✓✔]|\d+[.)](?=\s))\s*/u;

/**
 * Split input into separate entries on newlines, semicolons and commas.
 * A comma directly between digits is a decimal ("1,5 kg") and does not split.
 */
export function splitInput(input: string): string[] {
	return input
		.split(/\r?\n|;|,(?!\d)/)
		.map((s) => s.trim())
		.filter(Boolean);
}

export interface LineParser {
	/** One line into a name and quantity; null for blank lines. */
	parseLine: (raw: string) => ParsedLine | null;
	parseInput: (input: string) => ParsedLine[];
	/**
	 * An amount on its own, as typed in the entry sheet: "2", "x2", "600 g", "600 g + 1 pak".
	 * Empty input means "no amount" ([]); null when it can't be read.
	 */
	parseQtyText: (text: string) => Qty | null;
}

export function makeLineParser(words: Words): LineParser {
	/** every word, lowercase, to its unit; pieces are plain counts */
	const aliases = new Map<string, Unit | null>();
	for (const [unit, list] of Object.entries(words.units) as [Unit, string[]][]) {
		for (const w of list) aliases.set(w.toLowerCase(), unit);
	}
	for (const w of words.pieces) if (!aliases.has(w)) aliases.set(w.toLowerCase(), null);
	const normal = (w: string) => w.toLowerCase().replace(/\s+/g, ' ').replace(/’/g, "'");

	// a unit ends at a space or the end, so "2 gehakt" is not 2 g of "ehakt"
	const UNIT_RE = alternation([...aliases.keys()]);
	/** "of" after a unit: "2 cans of beans", "1 boîte d'ananas" */
	const OF = new RegExp(String.raw`^(?:${alternation(words.of)})(?:\s+|(?<=['’]))`, 'iu');

	const LEADING = new RegExp(
		String.raw`^(${NUM_RE})(?:\s*[x×])?\s*(?:(${UNIT_RE})\.?)?\s+(.+)$`,
		'iu'
	);
	const TRAILING = new RegExp(
		String.raw`^(.+?)\s+(?:[x×]\s*)?(${NUM_RE})\s*(?:(${UNIT_RE})\.?)?$`,
		'iu'
	);
	const QTY_PART = new RegExp(String.raw`^(?:[x×]\s*)?(${NUM_RE})\s*(?:(${UNIT_RE})\.?)?$`, 'iu');

	function toQty(num: string, unit: string | undefined): Qty | null {
		const value = parseNumber(num);
		if (value === null) return null;
		return [{ value, unit: unit ? (aliases.get(normal(unit)) ?? null) : null }];
	}

	function parseLine(raw: string): ParsedLine | null {
		const line = raw.replace(BULLET, '').replace(/\s+/g, ' ').trim();
		if (!line) return null;

		const lead = LEADING.exec(line);
		if (lead) {
			const qty = toQty(lead[1], lead[2]);
			const name = lead[2] ? lead[3].replace(OF, '') : lead[3];
			if (qty && name.trim()) return { name: name.trim(), qty };
		}
		const trail = TRAILING.exec(line);
		if (trail) {
			const qty = toQty(trail[2], trail[3]);
			if (qty) return { name: trail[1].trim(), qty };
		}
		return { name: line, qty: [] };
	}

	return {
		parseLine,
		parseInput: (input) =>
			splitInput(input)
				.map(parseLine)
				.filter((l): l is ParsedLine => l !== null),
		parseQtyText: (text) => {
			const trimmed = text.trim();
			if (!trimmed) return [];
			const parts: Qty = [];
			for (const piece of trimmed.split('+')) {
				const m = QTY_PART.exec(piece.trim());
				const qty = m ? toQty(m[1], m[2]) : null;
				if (!qty) return null;
				parts.push(...qty);
			}
			return parts;
		}
	};
}

/** The app's parser: every language's words. */
export const { parseLine, parseInput, parseQtyText } = makeLineParser(ALL_WORDS);

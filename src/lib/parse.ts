/**
 * Parsing what people type in the add sheet: one or more names, each with an optional amount.
 * "2 tomaten", "tomaten 2", "tomaten x2", "600 g kip", "melk, brood, eieren", pasted lists.
 */
import type { Qty, Unit } from './quantity';

export interface ParsedLine {
	name: string;
	qty: Qty;
}

const UNIT_ALIASES: Record<string, Unit | null> = {
	g: 'g',
	gr: 'g',
	gram: 'g',
	kg: 'kg',
	kilo: 'kg',
	ml: 'ml',
	l: 'l',
	liter: 'l',
	el: 'el',
	tl: 'tl',
	bosje: 'bosje',
	bosjes: 'bosje',
	blik: 'blik',
	blikje: 'blik',
	blikken: 'blik',
	blikjes: 'blik',
	pot: 'pot',
	potje: 'pot',
	potten: 'pot',
	potjes: 'pot',
	pak: 'pak',
	pakje: 'pak',
	pakken: 'pak',
	pakjes: 'pak',
	zak: 'zak',
	zakje: 'zak',
	zakken: 'zak',
	zakjes: 'zak',
	// pieces are plain counts
	st: null,
	stuk: null,
	stuks: null
};

const UNIT_RE = Object.keys(UNIT_ALIASES)
	.sort((a, b) => b.length - a.length)
	.join('|');
const NUM_RE = String.raw`\d+(?:[.,]\d+)?|\d+\/\d+|[½¼¾]`;

const LEADING = new RegExp(
	String.raw`^(${NUM_RE})(?:\s*[x×])?\s*(?:(${UNIT_RE})\.?)?\s+(.+)$`,
	'iu'
);
const TRAILING = new RegExp(
	String.raw`^(.+?)\s+(?:[x×]\s*)?(${NUM_RE})\s*(?:(${UNIT_RE})\.?)?$`,
	'iu'
);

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

function toQty(num: string, unit: string | undefined): Qty | null {
	const value = parseNumber(num);
	if (value === null) return null;
	return [{ value, unit: unit ? (UNIT_ALIASES[unit.toLowerCase()] ?? null) : null }];
}

/** List markers from pasted lists: "- ", "* ", "• ", "[ ] ", "☐ ", "1. ", "2) ". */
const BULLET = /^\s*(?:[-*•·◦▪–●○■□]|\[[ xX]?\]|[☐☑✓✔]|\d+[.)](?=\s))\s*/u;

/** Parse one line into a name and quantity. Returns null for blank lines. */
export function parseLine(raw: string): ParsedLine | null {
	const line = raw.replace(BULLET, '').replace(/\s+/g, ' ').trim();
	if (!line) return null;

	const lead = LEADING.exec(line);
	if (lead) {
		const qty = toQty(lead[1], lead[2]);
		if (qty) return { name: lead[3].trim(), qty };
	}
	const trail = TRAILING.exec(line);
	if (trail) {
		const qty = toQty(trail[2], trail[3]);
		if (qty) return { name: trail[1].trim(), qty };
	}
	return { name: line, qty: [] };
}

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

export function parseInput(input: string): ParsedLine[] {
	return splitInput(input)
		.map(parseLine)
		.filter((l): l is ParsedLine => l !== null);
}

const QTY_PART = new RegExp(String.raw`^(?:[x×]\s*)?(${NUM_RE})\s*(?:(${UNIT_RE})\.?)?$`, 'iu');

/**
 * Parse an amount on its own, as typed in the entry sheet: "2", "x2", "600 g", "600 g + 1 pak".
 * Empty input means "no amount" ([]); returns null when it can't be read.
 */
export function parseQtyText(text: string): Qty | null {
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

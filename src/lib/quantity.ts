/**
 * Quantities on list entries and recipe lines.
 *
 * A quantity is a list of parts so different units can coexist ("600 g + 1 pak").
 * An empty list means "unspecified": someone needs it, no amount given.
 * A part with `unit: null` is a plain count (also used for "st"/stuks).
 * Units are stored as these codes; on screen they are in the device's language (`unitLabel`), and
 * the parsers read the words of every language (src/lib/i18n/words/).
 */
import { t } from './i18n/index.ts';

export const UNITS = [
	'g',
	'kg',
	'ml',
	'l',
	'el',
	'tl',
	'bosje',
	'handvol',
	'blik',
	'pot',
	'pak',
	'zak',
	'bakje'
] as const;
export type Unit = (typeof UNITS)[number];

export interface QtyPart {
	value: number;
	unit: Unit | null;
}

export type Qty = QtyPart[];

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Units that convert into each other: [small, large, factor]. */
const FAMILIES: [Unit, Unit, number][] = [
	['g', 'kg', 1000],
	['ml', 'l', 1000]
];

function family(unit: Unit | null) {
	return FAMILIES.find(([small, large]) => unit === small || unit === large);
}

/**
 * Merge `add` into `base`: amounts add up (also across g/kg and ml/l; the sum keeps the larger
 * unit if either side used it), other units are kept side by side ("600 g + 1 pak"), and an
 * unspecified amount leaves the other side unchanged.
 */
export function mergeQty(base: Qty, add: Qty): Qty {
	const result = base.map((p) => ({ ...p }));
	for (const part of add) {
		const same = result.find((p) => p.unit === part.unit);
		if (same) {
			same.value = round(same.value + part.value);
			continue;
		}
		const fam = family(part.unit);
		const related = fam && result.find((p) => p.unit !== null && family(p.unit) === fam);
		if (fam && related) {
			const [small, large, factor] = fam;
			const inSmall = (p: QtyPart) => (p.unit === large ? p.value * factor : p.value);
			const total = inSmall(related) + inSmall(part);
			related.unit = related.unit === large || part.unit === large ? large : small;
			related.value = round(related.unit === large ? total / factor : total);
			continue;
		}
		result.push({ ...part });
	}
	return result;
}

export function isUnspecified(qty: Qty): boolean {
	return qty.length === 0;
}

const numberFormats = new Map<string, Intl.NumberFormat>();

/**
 * "1,5" or "1.5" by the device's language. No thousands separator: amounts are edited as text
 * and read back, and "1.000 g" would read as one gram.
 */
export function formatNumber(n: number): string {
	let format = numberFormats.get(t.intl);
	if (!format) {
		format = new Intl.NumberFormat(t.intl, { maximumFractionDigits: 2, useGrouping: false });
		numberFormats.set(t.intl, format);
	}
	return format.format(n);
}

/** "el" / "tbsp" / "c. à s.", "pak" / "packs" / "paquets" */
export function unitLabel(unit: Unit, value: number): string {
	const [one, more] = t.units[unit];
	return value > 1 ? more : one;
}

/** "600 g", "2 cans"; a plain count is just the number. */
export function formatPart(part: QtyPart): string {
	const n = formatNumber(part.value);
	return part.unit === null ? n : `${n} ${unitLabel(part.unit, part.value)}`;
}

/** "×4", "600 g", "600 g + 1 pak"; empty string when unspecified. */
export function formatQty(qty: Qty): string {
	return qty.map((p) => (p.unit === null ? `×${formatPart(p)}` : formatPart(p))).join(' + ');
}

/** Runtime validation for quantities coming from clients or JSON columns. */
export function isQty(value: unknown): value is Qty {
	return (
		Array.isArray(value) &&
		value.every(
			(p: unknown) =>
				typeof p === 'object' &&
				p !== null &&
				typeof (p as QtyPart).value === 'number' &&
				Number.isFinite((p as QtyPart).value) &&
				(p as QtyPart).value > 0 &&
				((p as QtyPart).unit === null ||
					(UNITS as readonly string[]).includes((p as QtyPart).unit!))
		)
	);
}

/** Multiply every amount (a meal ×2, half a batch of a sub-recipe). */
export function scaleQty(qty: Qty, factor: number): Qty {
	if (factor === 1) return qty;
	return qty.map((p) => ({ ...p, value: Math.round(p.value * factor * 100) / 100 }));
}

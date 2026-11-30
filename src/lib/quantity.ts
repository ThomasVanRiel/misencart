/**
 * Quantities on list entries and recipe lines.
 *
 * A quantity is a list of parts so different units can coexist ("600 g + 1 pak").
 * An empty list means "unspecified": someone needs it, no amount given.
 * A part with `unit: null` is a plain count (also used for "st"/stuks).
 */

export const UNITS = [
	'g',
	'kg',
	'ml',
	'l',
	'el',
	'tl',
	'bosje',
	'blik',
	'pot',
	'pak',
	'zak'
] as const;
export type Unit = (typeof UNITS)[number];

export interface QtyPart {
	value: number;
	unit: Unit | null;
}

export type Qty = QtyPart[];

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Merge `add` into `base`: same unit adds up, a new unit is appended,
 * and an unspecified amount leaves the other side unchanged.
 */
export function mergeQty(base: Qty, add: Qty): Qty {
	const result = base.map((p) => ({ ...p }));
	for (const part of add) {
		const same = result.find((p) => p.unit === part.unit);
		if (same) same.value = round(same.value + part.value);
		else result.push({ ...part });
	}
	return result;
}

export function isUnspecified(qty: Qty): boolean {
	return qty.length === 0;
}

const numberFormat = new Intl.NumberFormat('nl-BE', { maximumFractionDigits: 2 });

export function formatNumber(n: number): string {
	return numberFormat.format(n);
}

/** "×4", "600 g", "600 g + 1 pak"; empty string when unspecified. */
export function formatQty(qty: Qty): string {
	return qty
		.map((p) =>
			p.unit === null ? `×${formatNumber(p.value)}` : `${formatNumber(p.value)} ${p.unit}`
		)
		.join(' + ');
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

import type { Qty } from '../../quantity';

/**
 * An amount as text an agent can read and send back: "2", "600 g", "1.5 kg + 1 pak"; null
 * when no amount was given. Plain numbers (no locale grouping), so `parseQtyText` reads it back.
 */
export function amountText(qty: Qty): string | null {
	if (!qty.length) return null;
	return qty.map((p) => (p.unit ? `${p.value} ${p.unit}` : String(p.value))).join(' + ');
}

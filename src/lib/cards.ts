/** Loyalty card payloads, shared by the cards page and /api/cards. */
import { normalizeEan13 } from './barcode';

export type CardFormat = 'code128' | 'ean13' | 'qr';

export interface Card {
	id: number;
	name: string;
	code: string;
	format: CardFormat;
	/** optional: the shop this card belongs to */
	shopId: number | null;
}

export interface CardInput {
	id?: number;
	name: string;
	code: string;
	format: CardFormat;
	shopId?: number | null;
}

export function parseCardInput(raw: unknown): CardInput | string {
	if (typeof raw !== 'object' || raw === null) return 'not an object';
	const r = raw as Record<string, unknown>;
	if (r.id !== undefined && !(Number.isSafeInteger(r.id) && (r.id as number) > 0))
		return 'invalid id';
	if (typeof r.name !== 'string' || !r.name.trim() || r.name.length > 60) return 'invalid name';
	if (typeof r.code !== 'string' || !r.code.trim() || r.code.length > 300) return 'invalid code';
	if (r.format !== 'code128' && r.format !== 'ean13' && r.format !== 'qr') return 'invalid format';
	if (
		r.shopId !== undefined &&
		r.shopId !== null &&
		!(Number.isSafeInteger(r.shopId) && (r.shopId as number) > 0)
	)
		return 'invalid shopId';
	const code = r.code.trim();
	if (r.format === 'ean13' && !normalizeEan13(code)) return 'invalid ean13';
	if (r.format === 'code128' && !/^[\x20-\x7e]+$/.test(code)) return 'invalid code128';
	return {
		id: r.id as number | undefined,
		name: r.name.trim(),
		code: r.format === 'ean13' ? normalizeEan13(code)! : code,
		format: r.format,
		shopId: r.shopId as number | null | undefined
	};
}

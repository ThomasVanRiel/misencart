/**
 * Mutations sent from clients to POST /api/mutations.
 * Each carries a client-generated id so replays (retries, offline outbox) are idempotent.
 */
import { isQty, type Qty } from './quantity';

export type PickKind = 'prefix' | 'word' | 'substring' | 'typo' | 'subsequence' | 'suggested';
const PICK_KINDS: readonly string[] = [
	'prefix',
	'word',
	'substring',
	'typo',
	'subsequence',
	'suggested'
];

export type AddMutation = {
	id: string;
	type: 'add';
	listId: number;
	/** an existing product, or a name to find-or-create */
	item: { id: number } | { name: string };
	qty: Qty;
	/** present when the product was picked from search results for a query that isn't its name */
	search?: { query: string; kind: PickKind };
};

export type Mutation =
	| AddMutation
	| { id: string; type: 'undo_add'; target: string }
	| { id: string; type: 'set_qty'; entryId: number; qty: Qty }
	| { id: string; type: 'remove'; entryId: number }
	| { id: string; type: 'tick'; entryId: number }
	| { id: string; type: 'untick'; entryId: number };

export type AddResult = { entryId: number; itemId: number; created: boolean; itemCreated: boolean };
export type MutationResult = AddResult | { ok: true };

export type BatchItemResult =
	{ ok: true; result: MutationResult } | { ok: false; status: number; error: string };

export interface BatchResponse {
	results: BatchItemResult[];
	/** view version after applying the batch (see ListView.version) */
	version: number;
}

export const MAX_NAME_LENGTH = 80;
export const MAX_BATCH = 200;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isId = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
const isMutationId = (v: unknown): v is string =>
	typeof v === 'string' && v.length >= 8 && v.length <= 64 && /^[\w-]+$/.test(v);

/** Validate untrusted input; returns an error message or the typed mutation. */
export function parseMutation(raw: unknown): Mutation | string {
	if (!isObj(raw)) return 'not an object';
	if (!isMutationId(raw.id)) return 'invalid id';
	const id = raw.id;

	switch (raw.type) {
		case 'add': {
			if (!isId(raw.listId)) return 'invalid listId';
			if (!isQty(raw.qty)) return 'invalid qty';
			const item = raw.item;
			let parsedItem: AddMutation['item'];
			if (isObj(item) && isId(item.id)) parsedItem = { id: item.id };
			else if (
				isObj(item) &&
				typeof item.name === 'string' &&
				item.name.trim() &&
				item.name.length <= MAX_NAME_LENGTH
			)
				parsedItem = { name: item.name };
			else return 'invalid item';
			let search: AddMutation['search'];
			if (raw.search !== undefined) {
				const s = raw.search;
				if (
					!isObj(s) ||
					typeof s.query !== 'string' ||
					s.query.length > MAX_NAME_LENGTH ||
					typeof s.kind !== 'string' ||
					!PICK_KINDS.includes(s.kind)
				)
					return 'invalid search';
				search = { query: s.query, kind: s.kind as PickKind };
			}
			return { id, type: 'add', listId: raw.listId, item: parsedItem, qty: raw.qty, search };
		}
		case 'undo_add':
			return isMutationId(raw.target)
				? { id, type: 'undo_add', target: raw.target }
				: 'invalid target';
		case 'set_qty':
			if (!isId(raw.entryId)) return 'invalid entryId';
			if (!isQty(raw.qty)) return 'invalid qty';
			return { id, type: 'set_qty', entryId: raw.entryId, qty: raw.qty };
		case 'remove':
		case 'tick':
		case 'untick':
			if (!isId(raw.entryId)) return 'invalid entryId';
			return { id, type: raw.type, entryId: raw.entryId };
		default:
			return 'unknown type';
	}
}

/**
 * Random id for a mutation. Uses getRandomValues rather than randomUUID, which browsers only
 * offer in secure contexts (plain http on the LAN during setup would break adding).
 */
export function newMutationId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

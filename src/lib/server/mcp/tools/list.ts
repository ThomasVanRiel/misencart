/** Shopping-list tools: read the lists, add what someone names, change single entries. */
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { MAX_NAME_LENGTH, NOT_BOUGHT_REASONS, type AddResult } from '../../../mutations';
import { normalizeName } from '../../../normalize';
import { parseInput, parseQtyText } from '../../../parse';
import { createIndex, editDistance } from '../../../search';
import type { CatalogItem } from '../../../types';
import type { Db } from '../../db/client';
import { items, listEntries, lists, type ListKind } from '../../db/schema';
import { MutationError } from '../../list/mutations';
import { getCatalog, getListView } from '../../list/queries';
import { amountText } from '../format';
import {
	AF,
	F,
	listByKind,
	listKind,
	mutate,
	R,
	requestId,
	tool,
	ToolError,
	type McpContext
} from '../tool';

const NOT_BOUGHT_TEXT = {
	sold_out: 'sold out',
	too_pricey: 'too pricey',
	not_needed: 'not needed'
};

const getList = tool({
	name: 'get_list',
	scopes: R,
	title: 'Get the shopping list',
	description:
		'What is on the shopping lists now: each entry with its amount, who added it, which meals it is for, and whether it was not bought last time (with the reason). Two lists: "weekly" (the weekly shop) and "bulk" (an occasional big shop). Also says whether planned meals still wait for someone to check their ingredients in the app.',
	input: {
		list: z.enum(['weekly', 'bulk', 'all']).default('all').describe('Which list; default both')
	},
	write: false,
	run(ctx, { list }) {
		const view = getListView(ctx.db);
		const categories = new Map(view.categories.map((c) => [c.id, c.name]));
		const names = new Map(
			ctx.db
				.select()
				.from(lists)
				.all()
				.map((l) => [l.id, l])
		);
		return {
			lists: view.lists
				.filter((l) => list === 'all' || l.kind === list)
				.map((l) => ({
					list: l.kind,
					name: names.get(l.id)?.name ?? l.kind,
					entries: view.entries
						.filter((e) => e.listId === l.id)
						.map((e) => ({
							entry_id: e.id,
							name: e.name,
							amount: amountText(e.qty),
							status:
								e.status === 'bought'
									? 'in_cart'
									: e.status === 'not_bought'
										? 'not_bought'
										: 'open',
							added_by: e.addedBy.length ? e.addedBy : undefined,
							for_meals: e.meals.length ? e.meals : undefined,
							not_bought: e.notBought
								? {
										at: e.notBought.at,
										reason: e.notBought.reason ? NOT_BOUGHT_TEXT[e.notBought.reason] : null
									}
								: undefined,
							expiry: e.expiry ?? undefined,
							category: e.categoryId ? categories.get(e.categoryId) : undefined
						}))
				})),
			shopping_now: view.trips.length > 0,
			meals_to_check: view.pendingCheck
				? {
						meals: view.pendingCheck.meals.map((m) => m.title),
						products: view.pendingCheck.items,
						note: 'Someone in the family checks these ingredients in the app (Nakijken).'
					}
				: null
		};
	}
});

/**
 * Rough Dutch stem for near-duplicate checks: no plural ending, no doubled vowels or final
 * consonants ("tomaten" / "tomaat" → "tomat", "kippen" → "kip", "appels" → "appel").
 */
export function stem(normalized: string): string {
	let s = normalized;
	if (s.length > 4 && s.endsWith('en')) s = s.slice(0, -2);
	else if (s.length > 4 && s.endsWith("'s")) s = s.slice(0, -2);
	else if (s.length > 4 && s.endsWith('s')) s = s.slice(0, -1);
	return s.replace(/([aeiou])\1/g, '$1').replace(/([^aeiou])\1$/, '$1');
}

/** Products a name might mean when it isn't an exact name or alias: shown as "Did you mean …?". */
function candidatesFor(
	name: string,
	catalog: CatalogItem[],
	index: ReturnType<typeof createIndex<CatalogItem>>
) {
	const q = normalizeName(name);
	const found = index
		.search(name, 5)
		.filter(
			(r) => r.kind === 'prefix' || r.kind === 'word' || r.kind === 'typo' || r.kind === 'substring'
		)
		.map((r) => r.item);
	// plurals and spellings the search's typo limit misses ("tomaat" / "Tomaten")
	if (q.length >= 3) {
		const qs = stem(q);
		for (const c of catalog) {
			const near = [c.name, ...c.aliases]
				.map((n) => stem(normalizeName(n)))
				.some((n) => n === qs || (qs.length >= 5 && editDistance(qs, n, 1) <= 1));
			if (near && !found.includes(c)) found.push(c);
		}
	}
	return found.slice(0, 5).map((c) => c.name);
}

function openOnList(db: Db, listId: number): Set<number> {
	return new Set(
		db
			.select({ itemId: listEntries.itemId })
			.from(listEntries)
			.where(
				and(eq(listEntries.listId, listId), inArray(listEntries.status, ['open', 'not_bought']))
			)
			.all()
			.map((r) => r.itemId)
	);
}

export interface AddItemsLine {
	input: string;
	status: 'added' | 'needs_choice' | 'error';
	product?: string;
	new_product?: boolean;
	amount_on_list?: string | null;
	candidates?: string[];
	error?: string;
}

/** The product with the same word as `name`, give or take a plural ("tomaat" → Tomaten). */
export function sameWord(name: string, catalog: CatalogItem[]): CatalogItem | null {
	const q = normalizeName(name);
	if (q.length < 3) return null;
	const qs = stem(q);
	return (
		catalog.find((c) => [c.name, ...c.aliases].some((n) => stem(normalizeName(n)) === qs)) ?? null
	);
}

export function addItems(
	ctx: McpContext,
	input: {
		text: string;
		list: ListKind;
		create_new: boolean;
		request_id?: string;
		/** take a product with the same word (singular/plural) instead of asking: for voice */
		same_word?: boolean;
	}
) {
	const list = listByKind(ctx.db, input.list);
	const lines = parseInput(input.text);
	if (!lines.length) throw new ToolError('nothing to add');
	if (lines.length > 50) throw new ToolError('at most 50 items per call');
	const catalog = getCatalog(ctx.db);
	const index = createIndex(catalog);
	const onList = openOnList(ctx.db, list.id);

	const results: AddItemsLine[] = lines.map((line, i) => {
		const source = amountText(line.qty) ? `${line.name} (${amountText(line.qty)})` : line.name;
		if (line.name.length > MAX_NAME_LENGTH)
			return { input: source, status: 'error', error: 'name too long' };
		const match = index.exact(line.name) ?? (input.same_word ? sameWord(line.name, catalog) : null);
		if (!match && !input.create_new) {
			const candidates = candidatesFor(line.name, catalog, index);
			if (candidates.length) return { input: source, status: 'needs_choice', candidates };
		}
		// no amount and not on the list yet: the amount usually bought, as in the app
		const qty =
			!line.qty.length && match && !onList.has(match.id) && match.usualQty
				? match.usualQty
				: line.qty;
		try {
			const r = mutate(
				ctx,
				{
					type: 'add',
					listId: list.id,
					item: match ? { id: match.id } : { name: line.name },
					qty
				},
				input.request_id ? `add_items:${input.request_id}:${i}` : undefined
			) as AddResult;
			const entry = ctx.db
				.select({ qty: listEntries.qty })
				.from(listEntries)
				.where(eq(listEntries.id, r.entryId))
				.get();
			return {
				input: source,
				status: 'added',
				product: match?.name ?? catalogName(ctx.db, r.itemId),
				new_product: r.itemCreated,
				amount_on_list: entry ? amountText(entry.qty) : null
			};
		} catch (e) {
			if (e instanceof MutationError) return { input: source, status: 'error', error: e.message };
			throw e;
		}
	});

	const pending = results.filter((r) => r.status === 'needs_choice');
	return {
		list: list.kind,
		results,
		note: pending.length
			? 'Not added: these names resemble existing products. Call add_items again with the exact product name the user meant, or with create_new=true if it is a different product.'
			: undefined
	};
}

function catalogName(db: Db, itemId: number): string {
	return db.select({ name: items.name }).from(items).where(eq(items.id, itemId)).get()?.name ?? '';
}

const addItemsTool = tool({
	name: 'add_items',
	scopes: AF,
	title: 'Add items to the shopping list',
	description: [
		'Put products on a shopping list, as a person would type them in the app: product names in the family\'s language, each with an optional amount ("2 onions", "600 g mince", "milk"). Separate items with commas or new lines.',
		"Names are matched against the family's products (exact name or a known other name). A name that only resembles existing products is not added; you get the candidates back: call again with the exact name the user meant, or with create_new=true when it really is a new product. Without an amount, the amount the family usually buys is used. Adding a product that is already on the list adds to its amount.",
		"Only add what the user explicitly names. Adding a meal does not add its ingredients, and you must not add a recipe's ingredients here either: someone in the family checks those in the app."
	].join('\n\n'),
	input: {
		text: z.string().min(1).max(2000).describe('e.g. "melk, 2 uien, koffie"'),
		list: listKind,
		create_new: z
			.boolean()
			.default(false)
			.describe('Create names without an exact match as new products, even if similar ones exist'),
		request_id: requestId
	},
	write: true,
	run: (ctx, args) => addItems(ctx, args)
});

const getRegulars = tool({
	name: 'get_regulars',
	scopes: R,
	title: 'Usually bought, not on the list',
	description:
		'Products the family buys most weeks that are not on the list right now ("Often bought" in the app). Useful for "what are we forgetting?". Suggest them; only add what the user confirms.',
	input: { list: listKind },
	write: false,
	run(ctx, { list }) {
		const l = listByKind(ctx.db, list);
		return { list, products: (getListView(ctx.db).regulars[l.id] ?? []).map((r) => r.name) };
	}
});

const entryId = z.number().int().positive().describe('entry_id from get_list');

const removeEntry = tool({
	name: 'remove_entry',
	scopes: F,
	title: 'Remove an entry',
	description: 'Take an entry off the shopping list (it is not needed any more).',
	input: { entry_id: entryId },
	write: true,
	run(ctx, { entry_id }) {
		mutate(ctx, { type: 'remove', entryId: entry_id });
		return { removed: entry_id };
	}
});

const setAmount = tool({
	name: 'set_amount',
	scopes: F,
	title: 'Change an amount',
	description:
		'Set the amount of an entry: "2", "600 g", "1 pak", "600 g + 1 pak", or "" for no amount. Units: g, kg, ml, l, el, tl, bosje, handvol, blik, pot, pak, zak, bakje.',
	input: { entry_id: entryId, amount: z.string().max(60) },
	write: true,
	run(ctx, { entry_id, amount }) {
		const qty = parseQtyText(amount);
		if (!qty) throw new ToolError(`can't read the amount "${amount}"`);
		mutate(ctx, { type: 'set_qty', entryId: entry_id, qty });
		return { entry_id, amount: amountText(qty) };
	}
});

const tick = tool({
	name: 'tick',
	scopes: F,
	title: 'Mark as bought',
	description:
		'Mark an entry as bought ("I already bought eggs"). Shopping in the app\'s shop mode stays the main way to do this.',
	input: { entry_id: entryId },
	write: true,
	run(ctx, { entry_id }) {
		mutate(ctx, { type: 'tick', entryId: entry_id });
		return { entry_id, status: 'bought' };
	}
});

const untick = tool({
	name: 'untick',
	scopes: F,
	title: 'Back on the list',
	description: 'Undo "bought" or "not bought": the entry is open on the list again.',
	input: { entry_id: entryId },
	write: true,
	run(ctx, { entry_id }) {
		mutate(ctx, { type: 'untick', entryId: entry_id });
		return { entry_id, status: 'open' };
	}
});

const notBought = tool({
	name: 'not_bought',
	scopes: F,
	title: 'Mark as not bought',
	description: 'The entry was not bought; it stays on the list. The reason is optional.',
	input: {
		entry_id: entryId,
		reason: z.enum(NOT_BOUGHT_REASONS).optional().describe('sold_out, too_pricey or not_needed')
	},
	write: true,
	run(ctx, { entry_id, reason }) {
		mutate(ctx, { type: 'not_bought', entryId: entry_id, reason: reason ?? null });
		return { entry_id, status: 'not_bought', reason: reason ?? null };
	}
});

export const listTools = [
	getList,
	addItemsTool,
	getRegulars,
	removeEntry,
	setAmount,
	tick,
	untick,
	notBought
];

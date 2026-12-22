/**
 * Mutations sent from clients to POST /api/mutations.
 * Each carries a client-generated id so replays (retries, offline outbox) are idempotent.
 */
import { isQty, type Qty } from './quantity';
import { isIsoDate } from './week';
import { isRecipeIcon, type RecipeIcon } from './recipe-icons';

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
	/** put a removed entry back as it was, by the id of the `remove` mutation */
	| { id: string; type: 'undo_remove'; target: string }
	/** `tripId` when ticking in shop mode; `at` = when it happened on the device */
	| { id: string; type: 'tick'; entryId: number; tripId?: number; at?: string }
	| { id: string; type: 'untick'; entryId: number; tripId?: number; at?: string }
	| {
			id: string;
			type: 'not_bought';
			entryId: number;
			reason: NotBoughtReason | null;
			tripId?: number;
			at?: string;
	  }
	| { id: string; type: 'start_trip'; listId: number }
	| { id: string; type: 'end_trip'; tripId: number }
	/** a new shop, now the list's (and its open trip's) shop; `currentName` names the one left */
	| { id: string; type: 'create_shop'; listId: number; name: string; currentName?: string }
	| { id: string; type: 'rename_shop'; shopId: number; name: string }
	/** the list's shop from now on, and its open trip's */
	| { id: string; type: 'set_shop'; listId: number; shopId: number }
	/** a finished trip happened in another shop: relearns the walking order */
	| { id: string; type: 'set_trip_shop'; tripId: number; shopId: number }
	/** a recipe or free-text meal on a day; no date = one-off to check right away */
	| { id: string; type: 'plan_meal'; recipeId?: number; title?: string; date?: string | null }
	| { id: string; type: 'move_meal'; mealId: number; date: string; position?: number }
	| { id: string; type: 'mark_meal'; mealId: number; status: 'planned' | 'made' | 'skipped' }
	| { id: string; type: 'remove_meal'; mealId: number }
	/** give a free-text meal a recipe ("Pizza-avond" → Pizza margherita) */
	| { id: string; type: 'link_meal_recipe'; mealId: number; recipeId: number }
	/** the note on a day of the week menu ("Grandma visits"); null or empty clears it */
	| { id: string; type: 'set_day_note'; date: string; note: string | null }
	/** the family's free note on the week menu (a markdown subset); null or empty clears it */
	| { id: string; type: 'set_family_note'; note: string | null }
	/** the family's own icon for a recipe; null = back to the one from its name */
	| { id: string; type: 'set_recipe_icon'; recipeId: number; icon: RecipeIcon | null }
	/** "Volgende keer": the family's note on a recipe; null or empty clears it */
	| { id: string; type: 'set_recipe_note'; recipeId: number; note: string | null }
	/** the family's 1–5 stars for a recipe; null clears them */
	| { id: string; type: 'set_recipe_stars'; recipeId: number; stars: number | null }
	// "Producten opruimen"
	| { id: string; type: 'rename_item'; itemId: number; name: string }
	| { id: string; type: 'add_alias'; itemId: number; alias: string }
	| { id: string; type: 'remove_alias'; aliasId: number }
	| { id: string; type: 'merge_items'; fromId: number; intoId: number }
	| { id: string; type: 'archive_item'; itemId: number }
	| { id: string; type: 'nudge_order'; itemId: number; listId: number; direction: -1 | 1 }
	// categories: a member's pick for a product (null = none) wins over the name and assistants
	| { id: string; type: 'set_item_category'; itemId: number; categoryId: number | null }
	/** a new category; with `itemId`, that product goes in it */
	| { id: string; type: 'create_category'; name: string; hue?: number; itemId?: number }
	| { id: string; type: 'rename_category'; categoryId: number; name: string }
	| { id: string; type: 'set_category_hue'; categoryId: number; hue: number }
	| { id: string; type: 'remove_category'; categoryId: number }
	/** optional date for a product; `date` null clears it */
	| {
			id: string;
			type: 'set_expiry';
			/** an existing product, or a name to find-or-create (dating something not on the list) */
			itemId?: number;
			name?: string;
			date: string | null;
			kind: 'use_by' | 'best_before';
			entryId?: number;
			mealId?: number;
	  }
	/** check-screen result: decisions per product for these meals */
	| {
			id: string;
			type: 'check';
			listId: number;
			mealIds: number[];
			decisions: { itemId: number; decision: 'buy' | 'have' }[];
			/** already on the list: don't add the recipe's amount, just link the meal */
			share?: number[];
	  };

export type AddResult = { entryId: number; itemId: number; created: boolean; itemCreated: boolean };
export type MutationResult =
	| AddResult
	| { mealId: number }
	/** undo_remove: where the entry is now */
	| { entryId: number }
	| { added: number }
	| { tripId: number }
	| { shopId: number }
	| { categoryId: number }
	/** `suggestShop`: the trip's order fits another shop much better ("Was je in …?") */
	| { learned: boolean; suggestShop?: number }
	| { ok: true };

export const NOT_BOUGHT_REASONS = ['sold_out', 'too_pricey', 'not_needed'] as const;
export type NotBoughtReason = (typeof NOT_BOUGHT_REASONS)[number];

export type BatchItemResult =
	{ ok: true; result: MutationResult } | { ok: false; status: number; error: string };

export interface BatchResponse {
	results: BatchItemResult[];
	/** view version after applying the batch (see ListView.version) */
	version: number;
}

export const MAX_NAME_LENGTH = 80;
export const MAX_CATEGORY_NAME_LENGTH = 30;
const isCategoryName = (v: unknown): v is string =>
	typeof v === 'string' && !!v.trim() && v.length <= MAX_CATEGORY_NAME_LENGTH;
const isHue = (v: unknown): v is number =>
	Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) < 360;
export const MAX_SHOP_NAME_LENGTH = 40;
const isShopName = (v: unknown): v is string =>
	typeof v === 'string' && !!v.trim() && v.length <= MAX_SHOP_NAME_LENGTH;
/** longest "Volgende keer" note */
export const MAX_NOTE_LENGTH = 500;
/** longest note on a day of the week menu */
export const MAX_DAY_NOTE_LENGTH = 200;
/** longest free note on the week menu */
export const MAX_FAMILY_NOTE_LENGTH = 2000;
export const MAX_BATCH = 200;
export const MAX_STARS = 5;
export const isStars = (v: unknown): v is number =>
	Number.isSafeInteger(v) && (v as number) >= 1 && (v as number) <= MAX_STARS;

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
		case 'undo_remove':
			return isMutationId(raw.target)
				? { id, type: raw.type, target: raw.target }
				: 'invalid target';
		case 'set_qty':
			if (!isId(raw.entryId)) return 'invalid entryId';
			if (!isQty(raw.qty)) return 'invalid qty';
			return { id, type: 'set_qty', entryId: raw.entryId, qty: raw.qty };
		case 'remove':
			if (!isId(raw.entryId)) return 'invalid entryId';
			return { id, type: raw.type, entryId: raw.entryId };
		case 'tick':
		case 'untick':
		case 'not_bought': {
			if (!isId(raw.entryId)) return 'invalid entryId';
			if (raw.tripId !== undefined && !isId(raw.tripId)) return 'invalid tripId';
			if (raw.at !== undefined && (typeof raw.at !== 'string' || raw.at.length > 40))
				return 'invalid at';
			const base = {
				id,
				entryId: raw.entryId,
				tripId: raw.tripId,
				at: raw.at
			};
			if (raw.type !== 'not_bought') return { ...base, type: raw.type };
			if (raw.reason !== null && !(NOT_BOUGHT_REASONS as readonly unknown[]).includes(raw.reason))
				return 'invalid reason';
			return { ...base, type: 'not_bought', reason: raw.reason as NotBoughtReason | null };
		}
		case 'start_trip':
			return isId(raw.listId) ? { id, type: 'start_trip', listId: raw.listId } : 'invalid listId';
		case 'end_trip':
			return isId(raw.tripId) ? { id, type: 'end_trip', tripId: raw.tripId } : 'invalid tripId';
		case 'create_shop':
			if (!isId(raw.listId)) return 'invalid listId';
			if (!isShopName(raw.name)) return 'invalid name';
			if (raw.currentName !== undefined && !isShopName(raw.currentName))
				return 'invalid currentName';
			return {
				id,
				type: 'create_shop',
				listId: raw.listId,
				name: raw.name,
				currentName: raw.currentName
			};
		case 'rename_shop':
			if (!isId(raw.shopId)) return 'invalid shopId';
			if (!isShopName(raw.name)) return 'invalid name';
			return { id, type: 'rename_shop', shopId: raw.shopId, name: raw.name };
		case 'set_shop':
			if (!isId(raw.listId) || !isId(raw.shopId)) return 'invalid shop';
			return { id, type: 'set_shop', listId: raw.listId, shopId: raw.shopId };
		case 'set_trip_shop':
			if (!isId(raw.tripId) || !isId(raw.shopId)) return 'invalid shop';
			return { id, type: 'set_trip_shop', tripId: raw.tripId, shopId: raw.shopId };
		case 'plan_meal': {
			const recipeId = raw.recipeId;
			if (recipeId !== undefined && !isId(recipeId)) return 'invalid recipeId';
			const title = raw.title;
			if (
				title !== undefined &&
				(typeof title !== 'string' || !title.trim() || title.length > MAX_NAME_LENGTH)
			)
				return 'invalid title';
			if (recipeId === undefined && title === undefined) return 'recipe or title needed';
			if (raw.date !== undefined && raw.date !== null && !isIsoDate(raw.date))
				return 'invalid date';
			return {
				id,
				type: 'plan_meal',
				recipeId,
				title,
				date: raw.date ?? null
			};
		}
		case 'move_meal':
			if (!isId(raw.mealId)) return 'invalid mealId';
			if (!isIsoDate(raw.date)) return 'invalid date';
			if (
				raw.position !== undefined &&
				!(Number.isSafeInteger(raw.position) && (raw.position as number) >= 0)
			)
				return 'invalid position';
			return {
				id,
				type: 'move_meal',
				mealId: raw.mealId,
				date: raw.date,
				position: raw.position as number | undefined
			};
		case 'link_meal_recipe':
			if (!isId(raw.mealId)) return 'invalid mealId';
			if (!isId(raw.recipeId)) return 'invalid recipeId';
			return { id, type: 'link_meal_recipe', mealId: raw.mealId, recipeId: raw.recipeId };
		case 'set_day_note':
			if (!isIsoDate(raw.date)) return 'invalid date';
			if (
				raw.note !== null &&
				(typeof raw.note !== 'string' || raw.note.length > MAX_DAY_NOTE_LENGTH)
			)
				return 'invalid note';
			return { id, type: 'set_day_note', date: raw.date, note: raw.note };
		case 'set_family_note':
			if (
				raw.note !== null &&
				(typeof raw.note !== 'string' || raw.note.length > MAX_FAMILY_NOTE_LENGTH)
			)
				return 'invalid note';
			return { id, type: 'set_family_note', note: raw.note };
		case 'set_recipe_icon':
			if (!isId(raw.recipeId)) return 'invalid recipeId';
			if (raw.icon !== null && !isRecipeIcon(raw.icon)) return 'invalid icon';
			return { id, type: 'set_recipe_icon', recipeId: raw.recipeId, icon: raw.icon };
		case 'set_recipe_note':
			if (!isId(raw.recipeId)) return 'invalid recipeId';
			if (raw.note !== null && (typeof raw.note !== 'string' || raw.note.length > MAX_NOTE_LENGTH))
				return 'invalid note';
			return { id, type: 'set_recipe_note', recipeId: raw.recipeId, note: raw.note };
		case 'set_recipe_stars':
			if (!isId(raw.recipeId)) return 'invalid recipeId';
			if (raw.stars !== null && !isStars(raw.stars)) return 'invalid stars';
			return { id, type: 'set_recipe_stars', recipeId: raw.recipeId, stars: raw.stars };
		case 'mark_meal':
			if (!isId(raw.mealId)) return 'invalid mealId';
			if (raw.status !== 'planned' && raw.status !== 'made' && raw.status !== 'skipped')
				return 'invalid status';
			return { id, type: 'mark_meal', mealId: raw.mealId, status: raw.status };
		case 'rename_item':
		case 'add_alias': {
			if (!isId(raw.itemId)) return 'invalid itemId';
			const text = raw.type === 'rename_item' ? raw.name : raw.alias;
			if (typeof text !== 'string' || !text.trim() || text.length > MAX_NAME_LENGTH)
				return 'invalid name';
			return raw.type === 'rename_item'
				? { id, type: 'rename_item', itemId: raw.itemId, name: text }
				: { id, type: 'add_alias', itemId: raw.itemId, alias: text };
		}
		case 'remove_alias':
			return isId(raw.aliasId)
				? { id, type: 'remove_alias', aliasId: raw.aliasId }
				: 'invalid aliasId';
		case 'merge_items':
			if (!isId(raw.fromId) || !isId(raw.intoId) || raw.fromId === raw.intoId)
				return 'invalid merge';
			return { id, type: 'merge_items', fromId: raw.fromId, intoId: raw.intoId };
		case 'archive_item':
			return isId(raw.itemId) ? { id, type: 'archive_item', itemId: raw.itemId } : 'invalid itemId';
		case 'nudge_order':
			if (!isId(raw.itemId) || !isId(raw.listId)) return 'invalid nudge';
			if (raw.direction !== -1 && raw.direction !== 1) return 'invalid direction';
			return {
				id,
				type: 'nudge_order',
				itemId: raw.itemId,
				listId: raw.listId,
				direction: raw.direction
			};
		case 'set_item_category':
			if (!isId(raw.itemId)) return 'invalid itemId';
			if (raw.categoryId !== null && !isId(raw.categoryId)) return 'invalid categoryId';
			return { id, type: 'set_item_category', itemId: raw.itemId, categoryId: raw.categoryId };
		case 'create_category':
			if (!isCategoryName(raw.name)) return 'invalid name';
			if (raw.hue !== undefined && !isHue(raw.hue)) return 'invalid hue';
			if (raw.itemId !== undefined && !isId(raw.itemId)) return 'invalid itemId';
			return {
				id,
				type: 'create_category',
				name: raw.name,
				...(raw.hue !== undefined ? { hue: raw.hue } : {}),
				...(raw.itemId !== undefined ? { itemId: raw.itemId } : {})
			};
		case 'rename_category':
			if (!isId(raw.categoryId)) return 'invalid categoryId';
			if (!isCategoryName(raw.name)) return 'invalid name';
			return { id, type: 'rename_category', categoryId: raw.categoryId, name: raw.name };
		case 'set_category_hue':
			if (!isId(raw.categoryId)) return 'invalid categoryId';
			if (!isHue(raw.hue)) return 'invalid hue';
			return { id, type: 'set_category_hue', categoryId: raw.categoryId, hue: raw.hue };
		case 'remove_category':
			return isId(raw.categoryId)
				? { id, type: 'remove_category', categoryId: raw.categoryId }
				: 'invalid categoryId';
		case 'set_expiry':
			if (raw.itemId !== undefined && !isId(raw.itemId)) return 'invalid itemId';
			if (
				raw.name !== undefined &&
				(typeof raw.name !== 'string' || !raw.name.trim() || raw.name.length > MAX_NAME_LENGTH)
			)
				return 'invalid name';
			if (raw.itemId === undefined && raw.name === undefined) return 'item needed';
			if (raw.date !== null && !isIsoDate(raw.date)) return 'invalid date';
			if (raw.kind !== 'use_by' && raw.kind !== 'best_before') return 'invalid kind';
			if (raw.entryId !== undefined && !isId(raw.entryId)) return 'invalid entryId';
			if (raw.mealId !== undefined && !isId(raw.mealId)) return 'invalid mealId';
			return {
				id,
				type: 'set_expiry',
				itemId: raw.itemId,
				name: raw.name,
				date: raw.date,
				kind: raw.kind,
				entryId: raw.entryId,
				mealId: raw.mealId
			};
		case 'remove_meal':
			return isId(raw.mealId) ? { id, type: 'remove_meal', mealId: raw.mealId } : 'invalid mealId';
		case 'check': {
			if (!isId(raw.listId)) return 'invalid listId';
			if (
				!Array.isArray(raw.mealIds) ||
				!raw.mealIds.length ||
				raw.mealIds.length > 100 ||
				!raw.mealIds.every(isId)
			)
				return 'invalid mealIds';
			if (!Array.isArray(raw.decisions) || raw.decisions.length > 1000) return 'invalid decisions';
			const decisions: { itemId: number; decision: 'buy' | 'have' }[] = [];
			for (const d of raw.decisions as unknown[]) {
				if (!isObj(d) || !isId(d.itemId) || (d.decision !== 'buy' && d.decision !== 'have'))
					return 'invalid decision';
				decisions.push({ itemId: d.itemId, decision: d.decision });
			}
			if (raw.share !== undefined && (!Array.isArray(raw.share) || !raw.share.every(isId)))
				return 'invalid share';
			return {
				id,
				type: 'check',
				listId: raw.listId,
				mealIds: raw.mealIds,
				decisions,
				share: raw.share
			};
		}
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

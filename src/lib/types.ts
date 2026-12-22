/** View types shared by server loaders and client components. */
import type { NotBoughtReason, PickKind } from './mutations';
import type { EntryOrder } from './ordering';
import type { ParsedLine } from './parse';
import type { Qty } from './quantity';

export type ListKind = 'weekly' | 'bulk';

export interface ListSummary {
	id: number;
	kind: ListKind;
	openCount: number;
	/** the shop its next (or open) trip is in: decides the walking order shown */
	shopId: number | null;
}

/** A shop with its own walking order. Unnamed: a list's original shop ("Gewone winkel"). */
export interface ShopSummary {
	id: number;
	name: string | null;
	/** set on a list's own unnamed shop, which is only offered on that list */
	homeListId: number | null;
}

export interface EntryView {
	id: number;
	listId: number;
	itemId: number;
	name: string;
	qty: Qty;
	/** open; bought (only while its trip is in progress); not_bought (until the trip ends) */
	status: 'open' | 'bought' | 'not_bought';
	/** the product's current date, if set */
	expiry: { date: string; kind: 'use_by' | 'best_before' } | null;
	/** the kind used last time if this product was dated before (shop mode offers date chips) */
	datedBefore: 'use_by' | 'best_before' | null;
	/** last "niet gekocht", kept after the trip for "ma niet gekocht: uitverkocht" */
	notBought: { at: string; reason: NotBoughtReason | null } | null;
	order: EntryOrder;
	createdAt: string;
	/** when someone last put it on the list: adding more of an open entry counts */
	lastAddedAt: string;
	/** members who added it by hand, oldest first, deduplicated */
	addedBy: string[];
	/** meals it's for ("Curry", "Tacos ×2") */
	meals: string[];
	mealIds: number[];
	/** the product's category (`ListView.categories`), if it has one */
	categoryId: number | null;
	/** client-side only: not yet confirmed by the server */
	pending?: boolean;
	/** client-side only: id of the add mutation that created this not-yet-confirmed entry */
	pendingAdd?: string;
}

export interface CatalogItem {
	id: number;
	name: string;
	aliases: string[];
	freq: number;
	lastAddedAt: string | null;
	/** amount usually bought, used when adding without an amount */
	usualQty: Qty | null;
}

export interface RecipeSummary {
	id: number;
	name: string;
	ingredientCount: number;
	/** total time, if given */
	minutes: number | null;
	/** the family's own icon pick; null = the author's or from the name (`recipeIcon`) */
	icon: string | null;
	/** a linked recipe's icon as its author picked it */
	linkedIcon: string | null;
	/** product ids it uses, sub-recipes included (the ingredient filter) */
	itemIds: number[];
	/** linked to a recipe another family shared (read-only) */
	linked: boolean;
	freq: number;
	lastAddedAt: string | null;
	/** the last day it was marked made, if ever (sorting) */
	lastMade: string | null;
	/** the family's own 1–5 stars, null = not rated (sorting, filter) */
	stars: number | null;
}

export interface PendingCheck {
	meals: { id: number; title: string; addedBy: string | null }[];
	items: number;
}

export interface ListView {
	/** id of the latest event included in this view; increases with every change */
	version: number;
	lists: ListSummary[];
	/** shopping trips in progress */
	trips: { id: number; listId: number; shopId: number | null; startedAt: string }[];
	/** every shop in use; a list offers the named ones and its own (`shopOptions`) */
	shops: ShopSummary[];
	entries: EntryView[];
	catalog: CatalogItem[];
	recipes: RecipeSummary[];
	/** per list id: regular products not on that list */
	regulars: Record<number, { id: number; name: string }[]>;
	/** meals waiting to be checked (weekly list), if any */
	pendingCheck: PendingCheck | null;
	/** the family's categories, in their order */
	categories: CategoryView[];
	/** per list id: categories usually bought there with nothing on the list now ("Nog niets uit") */
	missingCategories: Record<number, number[]>;
	/** taken off a list recently, newest first: "Recent verwijderd" with Terugzetten */
	removed: RemovedView[];
}

/** An entry someone removed; `undo_remove` with `target` puts it back as it was. */
export interface RemovedView {
	/** id of the `remove` mutation */
	target: string;
	listId: number;
	itemId: number;
	name: string;
	qty: Qty;
	at: string;
}

/** A product category: a small coloured badge on the list. */
export interface CategoryView {
	id: number;
	name: string;
	/** 0–359 */
	hue: number;
}

/** What the add sheet asks the layout to add. */
export interface AddRequest {
	/** existing product, or a name to create */
	item: { id: number; name: string } | { name: string };
	line: ParsedLine;
	search?: { query: string; kind: PickKind };
}

export interface ExpiryInfo {
	itemName: string;
	/** "YYYY-MM-DD" */
	date: string;
	kind: 'use_by' | 'best_before';
	/** a use-by date before the meal's day */
	late: boolean;
}

export interface MealView {
	id: number;
	/** "YYYY-MM-DD"; null = one-off (not on the week menu) */
	date: string | null;
	position: number;
	title: string;
	recipeId: number | null;
	addedBy: string | null;
	addedById: number | null;
	status: 'planned' | 'made' | 'skipped';
	ingredientCount: number;
	/** ingredients without a check decision yet */
	toCheck: number;
	/** most urgent ingredient date, if any were set */
	expiry: ExpiryInfo | null;
	/**
	 * the recipe's products with their dates, plus products dated for this meal in particular
	 * (`extra`; also on free-text meals), for setting dates from the meal sheet
	 */
	ingredients: {
		itemId: number;
		name: string;
		/** the recipe's amount (sub-recipes scaled in); empty for `extra` products */
		qty: Qty;
		date: string | null;
		kind: 'use_by' | 'best_before' | null;
		extra: boolean;
	}[];
}

export interface WeekView {
	today: string;
	monday: string;
	week: number;
	/** `note`: the family's note on the day ("Grandma visits"); a day with only a note is free */
	days: { date: string; note: string | null; meals: MealView[] }[];
	/** the family's free note on the week menu (a markdown subset); `by`: who wrote it last */
	familyNote: { text: string; by: string | null; byId: number | null; at: string } | null;
	/** planned meals from earlier weeks that were never marked ("Nog te maken") */
	carryOver: MealView[];
	/** "Al even niet gemaakt" */
	/** "Al even niet gemaakt", best first, each with its reason */
	suggestions: {
		recipeId: number;
		name: string;
		weeks: number;
		reason: { kind: 'season' } | { kind: 'rhythm'; every: number } | { kind: 'weeks' };
		/** usual weekday (0 = Sunday): planned there when free */
		usualDay: number | null;
	}[];
	/** "Nog selder over na de soep? Bolognese gebruikt dat ook." */
	leftover: {
		meal: { id: number; title: string; date: string | null };
		items: string[];
		recipe: { id: number; name: string };
	} | null;
	/** "Tacos naar woensdag?" */
	moveSuggestion: { mealId: number; title: string; itemName: string; date: string } | null;
	/** every dated product, soonest first (not only recipe ingredients) */
	perishables: { itemId: number; name: string; date: string; kind: 'use_by' | 'best_before' }[];
}

/** One pasted ingredient line on the import confirmation screen. */
export interface ImportLine {
	/** the line as pasted ("1 cup basmati rice") */
	source: string;
	/** ingredient name as parsed ("basmati rice"); becomes an alias on save */
	english: string;
	qty: Qty;
	/** converted from cups/oz: shown as "± 200 g" */
	approximate: boolean;
	optional: boolean;
	/** Bekend / Nieuw / Kies */
	status: 'known' | 'new' | 'choose';
	/** the chosen product (an existing one, or a new name); null while status is 'choose' */
	item: { id: number; name: string } | { name: string } | null;
	/** for 'choose': the two options */
	choices?: ({ id: number; name: string } | { name: string })[];
}

export interface ImportView {
	name: string;
	instructions: string;
	originalText: string;
	lines: ImportLine[];
	/** the LLM fallback was used for some names */
	usedLlm: boolean;
}

/** A product in "Producten opruimen". */
export interface ProductInfo {
	id: number;
	name: string;
	aliases: { id: number; alias: string; source: string }[];
	/** times added to a list */
	uses: number;
	onList: boolean;
	/** active recipes using it */
	recipes: number;
	categoryId: number | null;
}

import { sql } from 'drizzle-orm';
import {
	blob,
	index,
	type AnySQLiteColumn,
	integer,
	primaryKey,
	real,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';
import { LOCALES } from '../../i18n/locales';
import type { Qty } from '../../quantity';

/** UTC ISO-8601 timestamp, e.g. 2026-11-30T09:15:00.000Z */
const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const lists = sqliteTable('lists', {
	id: integer('id').primaryKey(),
	kind: text('kind', { enum: ['weekly', 'bulk'] })
		.notNull()
		.unique(),
	name: text('name').notNull(),
	/** the shop the next trip on this list starts in: the last one used */
	shopId: integer('shop_id').references((): AnySQLiteColumn => shops.id)
});

/**
 * A shop with its own walking order, shared by both lists. Every list starts with one unnamed
 * shop (`home_list_id`); naming shops only matters once a family shops in more than one.
 */
export const shops = sqliteTable('shops', {
	id: integer('id').primaryKey(),
	/** null: the list's original shop, never named ("Gewone winkel") */
	name: text('name'),
	/** set on a list's original unnamed shop; it's only offered on that list */
	homeListId: integer('home_list_id').references((): AnySQLiteColumn => lists.id),
	createdAt: text('created_at').notNull().default(nowIso),
	archivedAt: text('archived_at')
});

/**
 * The family's own product categories ("Zuivel", "Bakspullen"), shown as a small badge on the
 * list. `key` links a default category to the built-in name seed (`CATEGORY_DEFAULTS`), so a
 * renamed default keeps its automatic products; categories a family adds have none.
 */
export const categories = sqliteTable(
	'categories',
	{
		id: integer('id').primaryKey(),
		name: text('name').notNull(),
		normalizedName: text('normalized_name').notNull(),
		key: text('key'),
		/** 0–359: the badge's colour */
		hue: integer('hue').notNull(),
		position: integer('position').notNull(),
		createdAt: text('created_at').notNull().default(nowIso),
		archivedAt: text('archived_at')
	},
	(t) => [
		uniqueIndex('categories_normalized_name_active')
			.on(t.normalizedName)
			.where(sql`${t.archivedAt} IS NULL`)
	]
);

export const CATEGORY_SOURCES = ['user', 'agent'] as const;
export type CategorySource = (typeof CATEGORY_SOURCES)[number];

export const items = sqliteTable(
	'items',
	{
		id: integer('id').primaryKey(),
		name: text('name').notNull(),
		normalizedName: text('normalized_name').notNull(),
		createdAt: text('created_at').notNull().default(nowIso),
		archivedAt: text('archived_at'),
		/**
		 * Set by a family member (`user`) or an assistant (`agent`); null id = explicitly none.
		 * No source = automatic, from the name (`seedCategoryKey`).
		 */
		categoryId: integer('category_id').references((): AnySQLiteColumn => categories.id),
		categorySource: text('category_source', { enum: CATEGORY_SOURCES })
	},
	(t) => [
		// One active product per normalized name; archived duplicates are allowed.
		uniqueIndex('items_normalized_name_active')
			.on(t.normalizedName)
			.where(sql`${t.archivedAt} IS NULL`)
	]
);

export const members = sqliteTable('members', {
	id: integer('id').primaryKey(),
	name: text('name').notNull(),
	createdAt: text('created_at').notNull().default(nowIso)
});

export const sessions = sqliteTable(
	'sessions',
	{
		id: integer('id').primaryKey(),
		memberId: integer('member_id').references(() => members.id, { onDelete: 'set null' }),
		/** sha256 of the cookie token; the token itself is never stored */
		tokenHash: text('token_hash').notNull().unique(),
		createdAt: text('created_at').notNull().default(nowIso),
		lastSeenAt: text('last_seen_at').notNull().default(nowIso),
		userAgent: text('user_agent')
	},
	(t) => [index('sessions_member').on(t.memberId)]
);

export const API_TOKEN_SCOPES = ['read', 'add', 'full'] as const;
export type ApiTokenScope = (typeof API_TOKEN_SCOPES)[number];

/** Labelled tokens for agents (MCP), one per agent; created in Instellingen → Koppelingen. */
export const apiTokens = sqliteTable('api_tokens', {
	id: integer('id').primaryKey(),
	label: text('label').notNull(),
	/** who the agent acts as; events show this member */
	memberId: integer('member_id')
		.notNull()
		.references(() => members.id),
	scope: text('scope', { enum: API_TOKEN_SCOPES }).notNull().default('full'),
	/** the language the agent gets (prompts, spoken answers): the creating device's language */
	locale: text('locale', { enum: LOCALES }).notNull().default('en'),
	/** sha256 of the token; the token itself is shown once and never stored */
	tokenHash: text('token_hash').notNull().unique(),
	createdAt: text('created_at').notNull().default(nowIso),
	lastUsedAt: text('last_used_at'),
	/** revoked tokens are kept for the audit trail */
	revokedAt: text('revoked_at')
});

export const settings = sqliteTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});

export const itemAliases = sqliteTable(
	'item_aliases',
	{
		id: integer('id').primaryKey(),
		itemId: integer('item_id')
			.notNull()
			.references(() => items.id, { onDelete: 'cascade' }),
		alias: text('alias').notNull(),
		normalizedAlias: text('normalized_alias').notNull(),
		source: text('source', { enum: ['user', 'import', 'search'] }).notNull(),
		createdAt: text('created_at').notNull().default(nowIso)
	},
	(t) => [uniqueIndex('item_aliases_item_alias').on(t.itemId, t.normalizedAlias)]
);

export const recipes = sqliteTable('recipes', {
	id: integer('id').primaryKey(),
	name: text('name').notNull(),
	normalizedName: text('normalized_name').notNull(),
	servings: integer('servings'),
	/** a pasted recipe, kept as-is for cooking */
	originalText: text('original_text'),
	instructions: text('instructions'),
	/** optional total time in minutes ("lengte"), used to filter shared recipes */
	minutes: integer('minutes'),
	/**
	 * Linked to a shared recipe (system db `public_recipes.id`): read-only here, its lines are
	 * re-matched to this family's products when the author changes it.
	 */
	linkedPublicId: integer('linked_public_id'),
	/** `public_recipes.updated_at` of the version the lines were matched from */
	linkedVersion: text('linked_version'),
	/** optional icon the family picked (`RECIPE_ICONS`); null = chosen from the name */
	icon: text('icon'),
	/** a linked recipe's icon as its author picked it; shown when the family picked none */
	linkedIcon: text('linked_icon'),
	/** "Volgende keer": the family's own note, shown when the recipe is opened; never shared */
	note: text('note'),
	noteBy: integer('note_by').references(() => members.id),
	noteAt: text('note_at'),
	/** the family's own 1–5 stars; null = not rated. Optional, never shared */
	stars: integer('stars'),
	/** Parts and steps written by an assistant (`src/lib/structure.ts`); null = none */
	structure: text('structure', { mode: 'json' }),
	createdAt: text('created_at').notNull().default(nowIso),
	updatedAt: text('updated_at').notNull().default(nowIso),
	archivedAt: text('archived_at')
});

/**
 * The family's optional photo of a recipe's result, one per recipe. Kept apart from `recipes` so
 * lists of recipes never load the bytes. Resized on the device before upload; never shared.
 */
export const recipePhotos = sqliteTable('recipe_photos', {
	recipeId: integer('recipe_id')
		.primaryKey()
		.references(() => recipes.id, { onDelete: 'cascade' }),
	/** image/webp, image/jpeg or image/png */
	type: text('type').notNull(),
	data: blob('data', { mode: 'buffer' }).notNull(),
	/** changes with every upload; part of the photo's URL so caches never show an old one */
	version: text('version').notNull(),
	memberId: integer('member_id').references(() => members.id),
	updatedAt: text('updated_at').notNull().default(nowIso)
});

export const recipeIngredients = sqliteTable(
	'recipe_ingredients',
	{
		id: integer('id').primaryKey(),
		recipeId: integer('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		itemId: integer('item_id')
			.notNull()
			.references(() => items.id),
		qty: text('qty', { mode: 'json' })
			.$type<Qty>()
			.notNull()
			.default(sql`'[]'`),
		/** the raw line ("a small bunch"), if any */
		qtyText: text('qty_text'),
		optional: integer('optional', { mode: 'boolean' }).notNull().default(false),
		position: integer('position').notNull().default(0),
		/** linked recipes: the shared ingredient name this line was matched from */
		linkedName: text('linked_name')
	},
	(t) => [index('recipe_ingredients_recipe').on(t.recipeId, t.position)]
);

/** Sub-recipes: lasagne = bolognese ×1 + bechamel ×1 + lasagnevellen. */
export const recipeComponents = sqliteTable(
	'recipe_components',
	{
		id: integer('id').primaryKey(),
		recipeId: integer('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		componentId: integer('component_id')
			.notNull()
			.references(() => recipes.id),
		/** scales the sub-recipe's amounts (½ = half a batch) */
		multiplier: real('multiplier').notNull().default(1),
		optional: integer('optional', { mode: 'boolean' }).notNull().default(false),
		/** shares the numbering of recipe_ingredients.position */
		position: integer('position').notNull().default(0)
	},
	(t) => [
		index('recipe_components_recipe').on(t.recipeId, t.position),
		index('recipe_components_component').on(t.componentId)
	]
);

/**
 * Derived: every product a recipe needs, sub-recipes expanded and scaled, one row per product.
 * Rebuilt when a recipe (or one of its sub-recipes) changes, and by `npm run recompute`.
 */
export const recipeFlat = sqliteTable(
	'recipe_flat',
	{
		recipeId: integer('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		itemId: integer('item_id')
			.notNull()
			.references(() => items.id),
		qty: text('qty', { mode: 'json' })
			.$type<Qty>()
			.notNull()
			.default(sql`'[]'`),
		optional: integer('optional', { mode: 'boolean' }).notNull().default(false),
		position: integer('position').notNull().default(0)
	},
	(t) => [primaryKey({ columns: [t.recipeId, t.itemId] }), index('recipe_flat_item').on(t.itemId)]
);

export const MEAL_STATUSES = ['planned', 'made', 'skipped'] as const;

/**
 * A recipe (or free text) someone intends to cook. `date` null = a one-off added from the
 * add sheet, not on the week menu.
 */
export const meals = sqliteTable(
	'meals',
	{
		/** AUTOINCREMENT: ids are never reused, since entry_sources and events keep them */
		id: integer('id').primaryKey({ autoIncrement: true }),
		date: text('date'),
		position: integer('position').notNull().default(0),
		recipeId: integer('recipe_id').references(() => recipes.id),
		title: text('title').notNull(),
		multiplier: real('multiplier').notNull().default(1),
		addedBy: integer('added_by').references(() => members.id),
		status: text('status', { enum: MEAL_STATUSES }).notNull().default('planned'),
		statusAt: text('status_at'),
		createdAt: text('created_at').notNull().default(nowIso)
	},
	(t) => [index('meals_date').on(t.date, t.position)]
);

/** A family's note on a day of the week menu ("Grandma visits"): one per day, apart from meals. */
export const dayNotes = sqliteTable('day_notes', {
	/** "YYYY-MM-DD" */
	date: text('date').primaryKey(),
	note: text('note').notNull(),
	/** who wrote it last */
	memberId: integer('member_id').references(() => members.id),
	updatedAt: text('updated_at').notNull().default(nowIso)
});

/**
 * The family's free note on the week menu ("Choose a meal for Friday", plans for a party): one
 * row (id 1), a small markdown subset, apart from any day.
 */
export const familyNote = sqliteTable('family_note', {
	id: integer('id').primaryKey(),
	note: text('note').notNull(),
	/** who wrote it last */
	memberId: integer('member_id').references(() => members.id),
	updatedAt: text('updated_at').notNull().default(nowIso)
});

export const mealChecks = sqliteTable(
	'meal_checks',
	{
		id: integer('id').primaryKey(),
		mealId: integer('meal_id')
			.notNull()
			.references(() => meals.id, { onDelete: 'cascade' }),
		itemId: integer('item_id')
			.notNull()
			.references(() => items.id),
		decision: text('decision', { enum: ['buy', 'have'] }).notNull(),
		decidedBy: integer('decided_by').references(() => members.id),
		decidedAt: text('decided_at').notNull().default(nowIso)
	},
	(t) => [uniqueIndex('meal_checks_meal_item').on(t.mealId, t.itemId)]
);

export const ENTRY_STATUSES = ['open', 'bought', 'not_bought'] as const;
export const NOT_BOUGHT_REASONS = ['sold_out', 'too_pricey', 'not_needed'] as const;

export const listEntries = sqliteTable(
	'list_entries',
	{
		id: integer('id').primaryKey(),
		listId: integer('list_id')
			.notNull()
			.references(() => lists.id),
		itemId: integer('item_id')
			.notNull()
			.references(() => items.id),
		/** JSON array of {value, unit}; [] = no amount given. See src/lib/quantity.ts */
		qty: text('qty', { mode: 'json' })
			.$type<Qty>()
			.notNull()
			.default(sql`'[]'`),
		status: text('status', { enum: ENTRY_STATUSES }).notNull().default('open'),
		notBoughtReason: text('not_bought_reason', { enum: NOT_BOUGHT_REASONS }),
		notBoughtAt: text('not_bought_at'),
		createdAt: text('created_at').notNull().default(nowIso),
		updatedAt: text('updated_at').notNull().default(nowIso)
	},
	(t) => [
		// At most one open entry per product per list: adding again merges.
		uniqueIndex('list_entries_open_item')
			.on(t.listId, t.itemId)
			.where(sql`${t.status} = 'open'`),
		index('list_entries_list_status').on(t.listId, t.status)
	]
);

export const entrySources = sqliteTable(
	'entry_sources',
	{
		id: integer('id').primaryKey(),
		entryId: integer('entry_id')
			.notNull()
			.references(() => listEntries.id, { onDelete: 'cascade' }),
		memberId: integer('member_id').references(() => members.id),
		/** no FK to meals (the table came later) */
		mealId: integer('meal_id'),
		addedAt: text('added_at').notNull().default(nowIso)
	},
	(t) => [index('entry_sources_entry').on(t.entryId)]
);

export const EXPIRY_KINDS = ['use_by', 'best_before'] as const;
export type ExpiryKind = (typeof EXPIRY_KINDS)[number];

/** Optional "te gebruiken tot" / "ten minste houdbaar tot" for a product bought for this week. */
export const expiries = sqliteTable(
	'expiries',
	{
		id: integer('id').primaryKey(),
		itemId: integer('item_id')
			.notNull()
			.references(() => items.id, { onDelete: 'cascade' }),
		entryId: integer('entry_id'),
		mealId: integer('meal_id'),
		/** "YYYY-MM-DD" */
		date: text('date').notNull(),
		kind: text('kind', { enum: EXPIRY_KINDS }).notNull(),
		createdBy: integer('created_by').references(() => members.id),
		createdAt: text('created_at').notNull().default(nowIso)
	},
	(t) => [index('expiries_item').on(t.itemId)]
);

export const CARD_FORMATS = ['code128', 'ean13', 'qr'] as const;
export type CardFormat = (typeof CARD_FORMATS)[number];

/** Loyalty cards and coupons shown at the checkout (e.g. Colruyt Xtra). */
export const loyaltyCards = sqliteTable('loyalty_cards', {
	id: integer('id').primaryKey(),
	name: text('name').notNull(),
	code: text('code').notNull(),
	format: text('format', { enum: CARD_FORMATS }).notNull(),
	position: integer('position').notNull().default(0),
	/** optional: showing this card after a trip says which shop it was */
	shopId: integer('shop_id').references(() => shops.id, { onDelete: 'set null' }),
	createdAt: text('created_at').notNull().default(nowIso)
});

/** One walk through the shop for one list. */
export const trips = sqliteTable(
	'trips',
	{
		id: integer('id').primaryKey(),
		listId: integer('list_id')
			.notNull()
			.references(() => lists.id),
		/** where it happened: the walking order it teaches; can be corrected after the trip */
		shopId: integer('shop_id').references(() => shops.id),
		startedAt: text('started_at').notNull().default(nowIso),
		endedAt: text('ended_at'),
		/** last tick (or the start): the trip ends by itself after TRIP_IDLE_MS without ticks */
		lastActivityAt: text('last_activity_at').notNull().default(nowIso),
		/** ignored for walking order (batch-ticked, too short) */
		discarded: integer('discarded', { mode: 'boolean' }).notNull().default(false)
	},
	(t) => [index('trips_list_open').on(t.listId, t.endedAt)]
);

/** The walking order, derived per (item, shop); rebuild with `npm run recompute`. */
export const itemStats = sqliteTable(
	'item_stats',
	{
		itemId: integer('item_id')
			.notNull()
			.references(() => items.id, { onDelete: 'cascade' }),
		shopId: integer('shop_id')
			.notNull()
			.references(() => shops.id),
		orderPos: real('order_pos').notNull(),
		orderWeight: integer('order_weight').notNull(),
		gapScore: real('gap_score').notNull().default(0),
		updatedAt: text('updated_at').notNull().default(nowIso)
	},
	(t) => [primaryKey({ columns: [t.itemId, t.shopId] })]
);

export const EVENT_TYPES = [
	'entry_added',
	'entry_qty_changed',
	'entry_removed',
	'entry_restored',
	'entry_ticked',
	'entry_unticked',
	'entry_not_bought',
	'check_decision',
	'meal_added',
	'meal_moved',
	'meal_marked',
	'meal_removed',
	'meal_recipe_linked',
	'day_note_set',
	'family_note_set',
	'search_pick',
	'import_confirm',
	'expiry_set',
	'item_created',
	'recipe_saved',
	'recipe_archived',
	'recipe_published',
	'recipe_unpublished',
	'recipe_linked',
	'recipe_unlinked',
	'recipe_synced',
	'recipe_icon_set',
	'recipe_note_set',
	'recipe_stars_set',
	'recipe_photo_set',
	'recipe_photo_removed',
	'recipe_structured',
	'trip_started',
	'trip_ended',
	'shop_created',
	'shop_renamed',
	'shop_set',
	'trip_shop_set',
	'card_saved',
	'card_removed',
	'item_renamed',
	'item_merged',
	'item_archived',
	'alias_added',
	'alias_removed',
	'order_nudged',
	'api_token_created',
	'api_token_revoked',
	'category_created',
	'category_renamed',
	'category_hue_set',
	'category_removed',
	'item_category_set',
	'family_language_set'
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Append-only log; the source of truth for all learning. */
export const events = sqliteTable(
	'events',
	{
		id: integer('id').primaryKey(),
		at: text('at').notNull().default(nowIso),
		memberId: integer('member_id'),
		type: text('type', { enum: EVENT_TYPES }).notNull(),
		listId: integer('list_id'),
		itemId: integer('item_id'),
		entryId: integer('entry_id'),
		mealId: integer('meal_id'),
		tripId: integer('trip_id'),
		payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>()
	},
	(t) => [index('events_type_at').on(t.type, t.at), index('events_item').on(t.itemId)]
);

/** Client-generated mutation ids already applied, with their result, for idempotent replays. */
export const appliedMutations = sqliteTable('applied_mutations', {
	id: text('id').primaryKey(),
	at: text('at').notNull().default(nowIso),
	result: text('result', { mode: 'json' }).$type<unknown>()
});

export type List = typeof lists.$inferSelect;
export type ListKind = List['kind'];
export type Item = typeof items.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type ListEntry = typeof listEntries.$inferSelect;
export type NotBoughtReason = (typeof NOT_BOUGHT_REASONS)[number];
export type Member = typeof members.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
export type Meal = typeof meals.$inferSelect;
export type ApiToken = typeof apiTokens.$inferSelect;

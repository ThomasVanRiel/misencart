/** The system database: which families exist and pending invites. Family data lives in its own file. */
import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import type { Qty } from '../../quantity';

const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const households = sqliteTable('households', {
	id: integer('id').primaryKey(),
	name: text('name').notNull(),
	normalizedName: text('normalized_name').notNull().unique(),
	slug: text('slug').notNull().unique(),
	/** database file, relative to $DATA_DIR */
	file: text('file').notNull().unique(),
	/** unused since /admin has its own login; kept for older databases */
	isAdmin: integer('is_admin', { mode: 'boolean' }).notNull().default(false),
	createdAt: text('created_at').notNull().default(nowIso),
	disabledAt: text('disabled_at')
});

export const invites = sqliteTable('invites', {
	id: integer('id').primaryKey(),
	/** sha256 of the token in the link; the token itself is never stored */
	tokenHash: text('token_hash').notNull().unique(),
	createdAt: text('created_at').notNull().default(nowIso),
	expiresAt: text('expires_at').notNull(),
	usedAt: text('used_at'),
	householdId: integer('household_id').references(() => households.id)
});

export type Household = typeof households.$inferSelect;

/** Server-wide settings, e.g. the admin password hash. */
export const systemSettings = sqliteTable('system_settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});

/** Sessions for /admin (separate from family sessions). */
export const adminSessions = sqliteTable('admin_sessions', {
	id: integer('id').primaryKey(),
	tokenHash: text('token_hash').notNull().unique(),
	createdAt: text('created_at').notNull().default(nowIso),
	lastSeenAt: text('last_seen_at').notNull().default(nowIso)
});

/**
 * Recipes a family shared with every family on this server (and the public page). A snapshot of
 * the author's recipe, by product *names*: each family matches them to its own products.
 */
export const publicRecipes = sqliteTable(
	'public_recipes',
	{
		id: integer('id').primaryKey(),
		householdId: integer('household_id')
			.notNull()
			.references(() => households.id),
		/** the recipe in the author family's database */
		sourceRecipeId: integer('source_recipe_id').notNull(),
		name: text('name').notNull(),
		normalizedName: text('normalized_name').notNull(),
		/** free text shown as "door …"; never the family name unless they typed it */
		author: text('author'),
		normalizedAuthor: text('normalized_author'),
		servings: integer('servings'),
		minutes: integer('minutes'),
		instructions: text('instructions'),
		/** the author family's icon pick (`RECIPE_ICONS`); null = from the name */
		icon: text('icon'),
		/** M14: the author's structure (refs "L1"… follow the lines' order); null = none or stale */
		structure: text('structure', { mode: 'json' }),
		/** the URL: /public/<slug>, from the name (`public_recipe_slugs` keeps earlier ones) */
		slug: text('slug'),
		createdAt: text('created_at').notNull().default(nowIso),
		/** changes on every republish; linked copies compare it to resync */
		updatedAt: text('updated_at').notNull().default(nowIso),
		removedAt: text('removed_at')
	},
	(t) => [uniqueIndex('public_recipes_source').on(t.householdId, t.sourceRecipeId)]
);

/**
 * Every slug a shared recipe has had. A slug is never handed to another recipe, so an old link
 * redirects to the renamed recipe (or 404s once it is no longer shared) instead of showing a
 * different one.
 */
export const publicRecipeSlugs = sqliteTable('public_recipe_slugs', {
	slug: text('slug').primaryKey(),
	publicRecipeId: integer('public_recipe_id')
		.notNull()
		.references(() => publicRecipes.id, { onDelete: 'cascade' }),
	createdAt: text('created_at').notNull().default(nowIso)
});

/** A product line (`name`) or a sub-recipe (`component_id`) of a shared recipe. */
export const publicRecipeLines = sqliteTable(
	'public_recipe_lines',
	{
		id: integer('id').primaryKey(),
		publicRecipeId: integer('public_recipe_id')
			.notNull()
			.references(() => publicRecipes.id, { onDelete: 'cascade' }),
		position: integer('position').notNull(),
		name: text('name'),
		normalizedName: text('normalized_name'),
		qty: text('qty', { mode: 'json' })
			.$type<Qty>()
			.notNull()
			.default(sql`'[]'`),
		componentId: integer('component_id').references(() => publicRecipes.id),
		multiplier: real('multiplier').notNull().default(1),
		optional: integer('optional', { mode: 'boolean' }).notNull().default(false)
	},
	(t) => [index('public_recipe_lines_recipe').on(t.publicRecipeId, t.position)]
);

export type PublicRecipe = typeof publicRecipes.$inferSelect;
export type PublicRecipeLine = typeof publicRecipeLines.$inferSelect;

/**
 * OAuth clients (dynamic client registration, RFC 7591), e.g. claude.ai's connector. Server-wide:
 * the family is chosen when someone signs in and approves. What they get is an ordinary API
 * token in their family database, listed and revocable under Koppelingen.
 */
export const oauthClients = sqliteTable('oauth_clients', {
	id: text('id').primaryKey(),
	name: text('name'),
	redirectUris: text('redirect_uris', { mode: 'json' }).$type<string[]>().notNull(),
	/** sha256 of the secret, for clients that asked for one; null = public client (PKCE only) */
	secretHash: text('secret_hash'),
	createdAt: text('created_at').notNull().default(nowIso),
	/** set on the first token; clients never used are pruned after a day */
	lastUsedAt: text('last_used_at')
});

export type OauthClient = typeof oauthClients.$inferSelect;

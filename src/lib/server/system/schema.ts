/** The system database: which families exist and pending invites. Family data lives in its own file. */
import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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

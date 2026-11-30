import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/** UTC ISO-8601 timestamp, e.g. 2026-11-30T09:15:00.000Z */
const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const lists = sqliteTable('lists', {
	id: integer('id').primaryKey(),
	kind: text('kind', { enum: ['weekly', 'bulk'] })
		.notNull()
		.unique(),
	name: text('name').notNull()
});

export const items = sqliteTable(
	'items',
	{
		id: integer('id').primaryKey(),
		name: text('name').notNull(),
		normalizedName: text('normalized_name').notNull(),
		createdAt: text('created_at').notNull().default(nowIso),
		archivedAt: text('archived_at')
	},
	(t) => [
		// One active product per normalized name; archived duplicates are allowed.
		uniqueIndex('items_normalized_name_active')
			.on(t.normalizedName)
			.where(sql`${t.archivedAt} IS NULL`)
	]
);

export type List = typeof lists.$inferSelect;
export type ListKind = List['kind'];
export type Item = typeof items.$inferSelect;

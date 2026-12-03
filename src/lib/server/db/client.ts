// Plain Node module (no $app imports) so scripts and tests can use it too.
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import * as schema from './schema';

export const DB_FILENAME = 'misencart.db';
export const MIGRATIONS_FOLDER = resolve('drizzle');

export function dbPathFor(dataDir: string): string {
	return join(dataDir, DB_FILENAME);
}

export function openDb(file: string) {
	if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
	const sqlite = new Database(file);
	sqlite.pragma('journal_mode = WAL');
	sqlite.pragma('foreign_keys = ON');
	sqlite.pragma('busy_timeout = 5000');
	return drizzle(sqlite, { schema });
}

export type Db = ReturnType<typeof openDb>;

export function migrateDb(db: Db, migrationsFolder = MIGRATIONS_FOLDER): void {
	// Migrations run in one transaction, where PRAGMA foreign_keys is a no-op: a table rebuild
	// (DROP TABLE) would cascade-delete rows that reference it. Switch FKs off around it instead.
	const sqlite = db.$client;
	sqlite.pragma('foreign_keys = OFF');
	try {
		migrate(db, { migrationsFolder });
		const broken = sqlite.pragma('foreign_key_check') as unknown[];
		if (broken.length) console.warn('foreign key check after migrating:', broken);
	} finally {
		sqlite.pragma('foreign_keys = ON');
	}
}

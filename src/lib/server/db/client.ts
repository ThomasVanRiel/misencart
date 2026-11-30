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
	migrate(db, { migrationsFolder });
}

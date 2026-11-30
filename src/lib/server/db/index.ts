import { DATA_DIR } from '$app/env/private';
import { dbPathFor, migrateDb, openDb, type Db } from './client';
import { seed } from './seed';

let instance: Db | undefined;

/** The app's database, opened lazily (so building never touches $DATA_DIR). */
export function getDb(): Db {
	instance ??= openDb(dbPathFor(DATA_DIR));
	return instance;
}

/** Bring the schema up to date and ensure seed data. Runs once at server start. */
export function prepareDb(): void {
	const db = getDb();
	migrateDb(db);
	seed(db);
}

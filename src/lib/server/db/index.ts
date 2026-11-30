import { join } from 'node:path';
import { DATA_DIR } from '$app/env/private';
import {
	adoptLegacyDatabase,
	householdDb,
	listHouseholds,
	openSystemDb,
	SYSTEM_DB,
	type SystemDb
} from '../system/households';
import type { Household } from '../system/schema';
import type { Db } from './client';

let system: SystemDb | undefined;

/** The system database (families, invites), opened lazily so building never touches $DATA_DIR. */
export function getSystem(): SystemDb {
	system ??= openSystemDb(join(DATA_DIR, SYSTEM_DB));
	return system;
}

/** A family's own database. */
export function dbFor(household: Pick<Household, 'file'>): Db {
	return householdDb(DATA_DIR, household);
}

/** At server start: adopt the pre-multi-family database, then migrate every family's database. */
export function prepareAll(): Household[] {
	const sys = getSystem();
	adoptLegacyDatabase(sys, DATA_DIR);
	const all = listHouseholds(sys);
	for (const h of all) dbFor(h);
	return all;
}

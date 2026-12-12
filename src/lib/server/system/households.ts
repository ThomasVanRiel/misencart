/**
 * Families ("households"): each has its own SQLite file. This module opens the system database,
 * finds families, creates them, and keeps one open connection per family database.
 */
import Database from 'better-sqlite3';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { displayName, normalizeName, slugify } from '../../normalize';
import { backfillSlugs } from '../sharing/slugs';
import { DB_FILENAME, migrateDb, openDb, type Db } from '../db/client';
import { seed } from '../db/seed';
import type { Locale } from '../../i18n/locales';
import * as schema from './schema';
import { households, invites, type Household } from './schema';

export const SYSTEM_DB = 'system.db';
export const HOUSEHOLD_DIR = 'households';
export const SYSTEM_MIGRATIONS = resolve('drizzle-system');
export const INVITE_DAYS = 14;

export type SystemDb = ReturnType<typeof openSystemDb>;
export { slugify };

export function openSystemDb(file: string, migrationsFolder = SYSTEM_MIGRATIONS) {
	if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
	const sqlite = new Database(file);
	sqlite.pragma('journal_mode = WAL');
	sqlite.pragma('foreign_keys = ON');
	sqlite.pragma('busy_timeout = 5000');
	const db = drizzle(sqlite, { schema });
	migrate(db, { migrationsFolder });
	backfillSlugs(db);
	return db;
}

/**
 * Before multi-family hosting there was one database at $DATA_DIR/misencart.db. Register it as the
 * first (admin) family, in place, so nothing moves and existing devices stay signed in.
 */
export function adoptLegacyDatabase(system: SystemDb, dataDir: string): Household | null {
	if (system.select().from(households).limit(1).get()) return null;
	if (!existsSync(join(dataDir, DB_FILENAME))) return null;
	return system
		.insert(households)
		.values({
			name: 'Ons gezin',
			normalizedName: normalizeName('Ons gezin'),
			slug: 'thuis',
			file: DB_FILENAME,
			isAdmin: true
		})
		.returning()
		.get();
}

export function listHouseholds(system: SystemDb): Household[] {
	return system.select().from(households).orderBy(asc(households.id)).all();
}

export function findHouseholdByName(system: SystemDb, name: string): Household | undefined {
	return system
		.select()
		.from(households)
		.where(and(eq(households.normalizedName, normalizeName(name)), isNull(households.disabledAt)))
		.get();
}

export function findHousehold(system: SystemDb, id: number): Household | undefined {
	return system
		.select()
		.from(households)
		.where(and(eq(households.id, id), isNull(households.disabledAt)))
		.get();
}

export class HouseholdError extends Error {}

/** A new family with an empty database (lists and staples seeded). */
export function createHousehold(
	system: SystemDb,
	dataDir: string,
	name: string,
	options: { isAdmin?: boolean; language?: Locale } = {}
): Household {
	const display = displayName(name).slice(0, 60);
	const normalized = normalizeName(display);
	if (!normalized) throw new HouseholdError('name');
	if (system.select().from(households).where(eq(households.normalizedName, normalized)).get()) {
		throw new HouseholdError('taken');
	}
	const base = slugify(display);
	let slug = base;
	for (let i = 2; system.select().from(households).where(eq(households.slug, slug)).get(); i++) {
		slug = `${base}-${i}`;
	}
	const file = `${HOUSEHOLD_DIR}/${slug}.db`;
	const household = system
		.insert(households)
		.values({
			name: display,
			normalizedName: normalized,
			slug,
			file,
			isAdmin: options.isAdmin ?? false
		})
		.returning()
		.get();
	householdDb(dataDir, household, options.language); // creates, migrates and seeds the file
	return household;
}

export function setHouseholdDisabled(system: SystemDb, id: number, disabled: boolean): void {
	system
		.update(households)
		.set({ disabledAt: disabled ? new Date().toISOString() : null })
		.where(eq(households.id, id))
		.run();
}

export function renameHousehold(system: SystemDb, id: number, name: string): void {
	const display = displayName(name).slice(0, 60);
	const normalized = normalizeName(display);
	const other = system
		.select()
		.from(households)
		.where(eq(households.normalizedName, normalized))
		.get();
	if (!normalized || (other && other.id !== id)) throw new HouseholdError('taken');
	system
		.update(households)
		.set({ name: display, normalizedName: normalized })
		.where(eq(households.id, id))
		.run();
}

// --- family databases ---

const open = new Map<string, Db>();

/** The family's database, opened (and migrated + seeded) once per process. */
export function householdDb(
	dataDir: string,
	household: Pick<Household, 'file'>,
	/** a new family's language (ignored once the family has one) */
	language?: Locale
): Db {
	const path = join(dataDir, household.file);
	let db = open.get(path);
	if (!db) {
		db = openDb(path);
		migrateDb(db);
		seed(db, language);
		open.set(path, db);
	}
	return db;
}

/** For tests: forget cached connections. */
export function closeAll(): void {
	for (const db of open.values()) db.$client.close();
	open.clear();
}

// --- invites ---

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** A one-time link token for a new family. */
export function createInvite(system: SystemDb, now = new Date()): string {
	const token = randomBytes(24).toString('base64url');
	system
		.insert(invites)
		.values({
			tokenHash: hashToken(token),
			expiresAt: new Date(now.getTime() + INVITE_DAYS * 86_400_000).toISOString()
		})
		.run();
	return token;
}

export function findInvite(system: SystemDb, token: string, now = new Date()) {
	if (!token || token.length > 100) return undefined;
	return system
		.select()
		.from(invites)
		.where(
			and(
				eq(invites.tokenHash, hashToken(token)),
				isNull(invites.usedAt),
				gt(invites.expiresAt, now.toISOString())
			)
		)
		.get();
}

export function useInvite(system: SystemDb, inviteId: number, householdId: number): void {
	system
		.update(invites)
		.set({ usedAt: new Date().toISOString(), householdId })
		.where(eq(invites.id, inviteId))
		.run();
}

export function openInvites(system: SystemDb, now = new Date()) {
	return system
		.select({ id: invites.id, createdAt: invites.createdAt, expiresAt: invites.expiresAt })
		.from(invites)
		.where(and(isNull(invites.usedAt), gt(invites.expiresAt, now.toISOString())))
		.orderBy(asc(invites.id))
		.all();
}

export function revokeInvite(system: SystemDb, inviteId: number): void {
	system
		.delete(invites)
		.where(and(eq(invites.id, inviteId), isNull(invites.usedAt)))
		.run();
}

/** A readable random family code (no 0/O, 1/l/I), for resetting a forgotten one. */
export function randomFamilyCode(length = 10): string {
	const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
	const bytes = randomBytes(length);
	return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

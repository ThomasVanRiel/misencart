import { asc, eq, sql } from 'drizzle-orm';
import { displayName, normalizeName } from '../../normalize';
import type { Db } from '../db/client';
import { members } from '../db/schema';

export const MAX_MEMBER_NAME = 40;

export function listMembers(db: Db) {
	return db
		.select({ id: members.id, name: members.name })
		.from(members)
		.orderBy(asc(members.name))
		.all();
}

/** Find a member by name (case/accents ignored) or add them. */
export function findOrCreateMember(db: Db, name: string): number {
	const wanted = normalizeName(name);
	const existing = listMembers(db).find((m) => normalizeName(m.name) === wanted);
	if (existing) return existing.id;
	return db
		.insert(members)
		.values({ name: displayName(name).slice(0, MAX_MEMBER_NAME) })
		.returning({ id: members.id })
		.get().id;
}

export function memberExists(db: Db, id: number): boolean {
	return !!db
		.select({ one: sql`1` })
		.from(members)
		.where(eq(members.id, id))
		.get();
}

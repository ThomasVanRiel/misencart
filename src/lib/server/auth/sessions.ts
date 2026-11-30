import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { eq, lt } from 'drizzle-orm';
import type { Db } from '../db/client';
import { members, sessions, settings } from '../db/schema';

export const SESSION_COOKIE = 'misencart_session';
export const SESSION_MAX_AGE_S = 365 * 24 * 60 * 60;
/** Extend the cookie and last_seen_at at most this often. */
export const SESSION_TOUCH_MS = 24 * 60 * 60 * 1000;

const PIN_HASH_KEY = 'pin_hash';

export interface SessionInfo {
	id: number;
	memberId: number | null;
	memberName: string | null;
	lastSeenAt: string;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function getPinHash(db: Db): string | undefined {
	return db.select().from(settings).where(eq(settings.key, PIN_HASH_KEY)).get()?.value;
}

export function setPinHash(db: Db, hash: string): void {
	db.insert(settings)
		.values({ key: PIN_HASH_KEY, value: hash })
		.onConflictDoUpdate({ target: settings.key, set: { value: hash } })
		.run();
}

/** Returns the cookie token; only its hash is stored. */
export function createSession(db: Db, memberId: number | null, userAgent: string | null): string {
	const token = randomBytes(32).toString('base64url');
	db.insert(sessions)
		.values({ tokenHash: hashToken(token), memberId, userAgent: userAgent?.slice(0, 200) ?? null })
		.run();
	return token;
}

export function getSession(db: Db, token: string | undefined): SessionInfo | null {
	if (!token || token.length > 100) return null;
	const row = db
		.select({
			id: sessions.id,
			memberId: sessions.memberId,
			memberName: members.name,
			lastSeenAt: sessions.lastSeenAt
		})
		.from(sessions)
		.leftJoin(members, eq(members.id, sessions.memberId))
		.where(eq(sessions.tokenHash, hashToken(token)))
		.get();
	if (!row) return null;
	const age = Date.now() - new Date(row.lastSeenAt).getTime();
	if (age > SESSION_MAX_AGE_S * 1000) {
		db.delete(sessions).where(eq(sessions.id, row.id)).run();
		return null;
	}
	return row;
}

/** True when the cookie should be re-sent with a fresh expiry. */
export function touchSession(db: Db, session: SessionInfo, now = new Date()): boolean {
	if (now.getTime() - new Date(session.lastSeenAt).getTime() < SESSION_TOUCH_MS) return false;
	db.update(sessions)
		.set({ lastSeenAt: now.toISOString() })
		.where(eq(sessions.id, session.id))
		.run();
	return true;
}

export function setSessionMember(db: Db, sessionId: number, memberId: number): void {
	db.update(sessions).set({ memberId }).where(eq(sessions.id, sessionId)).run();
}

export function deleteSession(db: Db, sessionId: number): void {
	db.delete(sessions).where(eq(sessions.id, sessionId)).run();
}

/** Log out every device (after changing the PIN). */
export function deleteAllSessions(db: Db): void {
	db.delete(sessions).run();
}

export function pruneSessions(db: Db, now = new Date()): void {
	const cutoff = new Date(now.getTime() - SESSION_MAX_AGE_S * 1000).toISOString();
	db.delete(sessions).where(lt(sessions.lastSeenAt, cutoff)).run();
}

/**
 * One-time code needed to choose the household PIN on a fresh install, so a stranger who finds
 * the site first can't claim it. Printed to the server log, or set via SETUP_CODE.
 */
let setupCode: string | undefined;

export function getSetupCode(fromEnv: string | undefined): string {
	setupCode ??= fromEnv?.trim() || randomBytes(5).toString('hex').toUpperCase();
	return setupCode;
}

export function checkSetupCode(given: string, expected: string): boolean {
	const a = Buffer.from(given.trim().toUpperCase());
	const b = Buffer.from(expected.toUpperCase());
	return a.length === b.length && timingSafeEqual(a, b);
}

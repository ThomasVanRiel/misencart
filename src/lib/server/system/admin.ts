/**
 * The server admin (/admin): a password of its own, independent of any family, so only the
 * person running the server can invite families or switch them off.
 */
import { createHash, randomBytes } from 'node:crypto';
import { eq, lt } from 'drizzle-orm';
import type { SystemDb } from './households';
import { adminSessions, systemSettings } from './schema';

export const ADMIN_COOKIE = 'misencart_admin';
export const ADMIN_SESSION_DAYS = 30;
export const MIN_ADMIN_PASSWORD = 12;
const HASH_KEY = 'admin_password_hash';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function getAdminHash(system: SystemDb): string | undefined {
	return system.select().from(systemSettings).where(eq(systemSettings.key, HASH_KEY)).get()?.value;
}

export function setAdminHash(system: SystemDb, hash: string): void {
	system
		.insert(systemSettings)
		.values({ key: HASH_KEY, value: hash })
		.onConflictDoUpdate({ target: systemSettings.key, set: { value: hash } })
		.run();
	// a new password signs every admin session out
	system.delete(adminSessions).run();
}

export function createAdminSession(system: SystemDb): string {
	const token = randomBytes(32).toString('base64url');
	system
		.insert(adminSessions)
		.values({ tokenHash: hashToken(token) })
		.run();
	return token;
}

export function isAdminSession(
	system: SystemDb,
	token: string | undefined,
	now = new Date()
): boolean {
	if (!token || token.length > 100) return false;
	const row = system
		.select()
		.from(adminSessions)
		.where(eq(adminSessions.tokenHash, hashToken(token)))
		.get();
	if (!row) return false;
	if (now.getTime() - Date.parse(row.lastSeenAt) > ADMIN_SESSION_DAYS * 86_400_000) {
		system.delete(adminSessions).where(eq(adminSessions.id, row.id)).run();
		return false;
	}
	system
		.update(adminSessions)
		.set({ lastSeenAt: now.toISOString() })
		.where(eq(adminSessions.id, row.id))
		.run();
	return true;
}

export function deleteAdminSession(system: SystemDb, token: string | undefined): void {
	if (token)
		system
			.delete(adminSessions)
			.where(eq(adminSessions.tokenHash, hashToken(token)))
			.run();
}

export function pruneAdminSessions(system: SystemDb, now = new Date()): void {
	const cutoff = new Date(now.getTime() - ADMIN_SESSION_DAYS * 86_400_000).toISOString();
	system.delete(adminSessions).where(lt(adminSessions.lastSeenAt, cutoff)).run();
}

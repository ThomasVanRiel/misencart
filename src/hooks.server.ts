import { json } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { BACKUP_KEEP, DATA_DIR, SETUP_CODE } from '$app/env/private';
import { scheduleBackups } from '#lib/server/db/backup.ts';
import { parseSessionCookie, setSessionCookie } from '#lib/server/auth/cookies.ts';
import {
	getSession,
	getSetupCode,
	pruneSessions,
	SESSION_COOKIE,
	touchSession
} from '#lib/server/auth/sessions.ts';
import { dbFor, getSystem, prepareAll } from '#lib/server/db/index.ts';
import { findHousehold } from '#lib/server/system/households.ts';
import { getAdminHash, pruneAdminSessions } from '#lib/server/system/admin.ts';
import { DB_FILENAME } from '#lib/server/db/client.ts';
import { households } from '#lib/server/system/schema.ts';
import { eq } from 'drizzle-orm';

export const init: ServerInit = () => {
	const all = prepareAll();
	for (const h of all) pruneSessions(dbFor(h));
	if (BACKUP_KEEP > 0) scheduleBackups(getSystem(), (h) => dbFor(h), DATA_DIR, BACKUP_KEEP);
	const code = getSetupCode(SETUP_CODE);
	if (!all.length) {
		console.log(`[misencart] No family yet. Open /setup and enter this setup code: ${code}`);
	}
	const system = getSystem();
	pruneAdminSessions(system);
	if (!getAdminHash(system)) {
		console.log(
			`[misencart] No admin password yet. Open /admin and enter this setup code: ${code}`
		);
	}
};

/** Reachable without a session. Pages enforce login in their layouts; the API is gated here. */
const PUBLIC_API = new Set<string>();

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.session = null;
	event.locals.household = null;
	event.locals.db = null;

	const cookie = parseSessionCookie(event.cookies.get(SESSION_COOKIE));
	if (cookie) {
		const system = getSystem();
		// cookies from before multi-family hosting belong to the adopted original database
		const household = cookie.householdId
			? findHousehold(system, cookie.householdId)
			: system.select().from(households).where(eq(households.file, DB_FILENAME)).get();
		if (household && !household.disabledAt) {
			const db = dbFor(household);
			const session = getSession(db, cookie.token);
			if (session) {
				event.locals.session = session;
				event.locals.household = household;
				event.locals.db = db;
				// refresh the expiry (and upgrade old cookies to "<family>.<token>")
				if (touchSession(db, session) || !cookie.householdId) {
					setSessionCookie(event.cookies, household.id, cookie.token);
				}
			}
		}
	}

	const path = event.url.pathname;
	if (path.startsWith('/api/') && !PUBLIC_API.has(path) && !event.locals.session) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	return resolve(event);
};

import { json } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { BACKUP_KEEP, DATA_DIR, SETUP_CODE } from '$app/env/private';
import { scheduleBackups } from '#lib/server/db/backup.ts';
import { setSessionCookie } from '#lib/server/auth/cookies.ts';
import {
	getPinHash,
	getSession,
	getSetupCode,
	pruneSessions,
	SESSION_COOKIE,
	touchSession
} from '#lib/server/auth/sessions.ts';
import { getDb, prepareDb } from '#lib/server/db/index.ts';

export const init: ServerInit = () => {
	prepareDb();
	const db = getDb();
	pruneSessions(db);
	if (BACKUP_KEEP > 0) scheduleBackups(db, DATA_DIR, BACKUP_KEEP);
	if (!getPinHash(db)) {
		console.log(
			`[misencart] No household PIN yet. Open /setup and enter this setup code: ${getSetupCode(SETUP_CODE)}`
		);
	}
};

/** Reachable without a session. Pages enforce login in their layouts; the API is gated here. */
const PUBLIC_API = new Set<string>();

export const handle: Handle = async ({ event, resolve }) => {
	const db = getDb();
	const token = event.cookies.get(SESSION_COOKIE);
	const session = getSession(db, token);
	event.locals.session = session;
	if (session && token && touchSession(db, session)) setSessionCookie(event.cookies, token);

	const path = event.url.pathname;
	if (path.startsWith('/api/') && !PUBLIC_API.has(path) && !session) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	return resolve(event);
};

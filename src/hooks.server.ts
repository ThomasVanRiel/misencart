import { json } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import {
	BACKUP_KEEP,
	DATA_DIR,
	DEFAULT_ACCENT,
	DEFAULT_LANGUAGE,
	SETUP_CODE
} from '$app/env/private';
import { GINGHAM } from '#lib/accents.ts';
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
import {
	authenticateToken,
	requestToken,
	tokenLimiter,
	touchToken
} from '#lib/server/auth/tokens.ts';
import { DB_FILENAME } from '#lib/server/db/client.ts';
import { isCrossSiteForm } from '#lib/server/csrf.ts';
import { mcpChallenge, wellKnown } from '#lib/server/auth/oauth.ts';
import { households, type Household } from '#lib/server/system/schema.ts';
import { API_TOKEN_SCOPES, type TokenScope } from '#lib/server/db/schema.ts';
import { eq } from 'drizzle-orm';
import { DEFAULT_LOCALE, LOCALE_COOKIE, pickLocale } from '#lib/i18n/index.ts';
import { withLocale } from '#lib/server/i18n.ts';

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

/**
 * Reachable without a session. Pages enforce login in their layouts; the API is gated here.
 * A watch starts pairing and polls for its token here (docs/WATCH.md).
 */
const PUBLIC_API = new Set<string>(['/api/watch/pair', '/api/watch/pair/poll']);

const WATCH_SCOPES: readonly TokenScope[] = ['shop', 'full'];
/**
 * API tokens work only here, and cookie sessions don't: the MCP endpoint, the plain add
 * endpoint for voice assistants that don't speak MCP and the dashboard summary (any agent
 * scope), and shop mode for a paired watch (scope `shop`, or `full`).
 */
const TOKEN_PATHS = new Map<string, readonly TokenScope[]>([
	['/mcp', API_TOKEN_SCOPES],
	['/api/add', API_TOKEN_SCOPES],
	['/api/summary', API_TOKEN_SCOPES],
	['/api/watch/list', WATCH_SCOPES],
	['/api/watch/mutations', WATCH_SCOPES]
]);

/**
 * TOKEN_PATHS: authenticate with `api-key: mc_<family>_<secret>` or `Authorization: Bearer …`
 * (never a cookie, never a
 * query string). Wrong or revoked tokens count against a per-IP limiter.
 */
function authenticateMcp(
	event: Parameters<Handle>[0]['event'],
	scopes: readonly TokenScope[]
): Response | null {
	const ip = event.getClientAddress();
	const wait = tokenLimiter.retryAfter(ip);
	if (wait > 0) {
		return json(
			{ error: 'too many attempts' },
			{ status: 429, headers: { 'retry-after': String(Math.ceil(wait / 1000)) } }
		);
	}
	const unauthorized = () =>
		json(
			{ error: 'unauthorized' },
			// points OAuth clients (claude.ai) at /.well-known/oauth-protected-resource/mcp
			{ status: 401, headers: { 'www-authenticate': mcpChallenge(event.url.origin) } }
		);

	const token = requestToken(event.request.headers);
	if (!token) return unauthorized(); // no token at all is not a guess
	const auth = authenticateToken<Household>(token, (id) => findHousehold(getSystem(), id), dbFor);
	if (!auth) {
		tokenLimiter.fail(ip);
		return unauthorized();
	}
	tokenLimiter.succeed(ip);
	// a real token, just not for this endpoint (a watch's on /mcp): not a guess
	if (!scopes.includes(auth.token.scope)) return json({ error: 'forbidden' }, { status: 403 });
	touchToken(auth.db, auth.token);
	event.locals.household = auth.household;
	event.locals.db = auth.db;
	event.locals.apiToken = auth.token;
	return null;
}

/** The server's accent and the phone-bar colours, filled into app.html (see theme.ts). */
const GINGHAM_TABLE = JSON.stringify(GINGHAM);
const fillShell = (html: string, locale: string) =>
	html
		.replace('%lang%', locale)
		.replaceAll('%accent%', DEFAULT_ACCENT)
		.replace('%gingham%', GINGHAM[DEFAULT_ACCENT].light)
		.replace('%gingham_table%', GINGHAM_TABLE);

/**
 * Every request runs in the device's language (cookie, else the server's DEFAULT_LANGUAGE, which
 * may be "auto" for Accept-Language), which `t` reads;
 * pages carry it in <html lang> for the browser. Agents and voice assistants get their
 * connection's language (handleRequest, once the token is known). A watch gets its own
 * Accept-Language.
 */
export const handle: Handle = ({ event, resolve }) => {
	const path = event.url.pathname;
	const acceptLanguage = event.request.headers.get('accept-language');
	const locale = path.startsWith('/api/watch/')
		? // a watch says its own language; amounts come formatted in it
			pickLocale(undefined, acceptLanguage, 'auto')
		: TOKEN_PATHS.has(path)
			? DEFAULT_LOCALE
			: pickLocale(event.cookies.get(LOCALE_COOKIE), acceptLanguage, DEFAULT_LANGUAGE);
	event.locals.locale = locale;
	return withLocale(locale, () =>
		handleRequest({
			event,
			resolve: (e, opts) =>
				resolve(e, {
					...opts,
					transformPageChunk: ({ html }) => fillShell(html, locale)
				})
		})
	);
};

const handleRequest: Handle = async ({ event, resolve }) => {
	event.locals.session = null;
	event.locals.household = null;
	event.locals.db = null;
	event.locals.apiToken = null;

	const path = event.url.pathname;
	if (isCrossSiteForm(event.request, event.url.origin, path)) {
		return new Response('Cross-site form submissions are forbidden', { status: 403 });
	}
	const scopes = TOKEN_PATHS.get(path);
	if (scopes) {
		const refused = authenticateMcp(event, scopes);
		if (refused) return refused;
		// a watch keeps its own Accept-Language (handle)
		if (path.startsWith('/api/watch/')) return resolve(event);
		// the agent gets the language of the device that connected it
		const locale = event.locals.apiToken!.locale;
		event.locals.locale = locale;
		return withLocale(locale, () => resolve(event));
	}
	if (path.startsWith('/.well-known/')) {
		const doc = event.request.method === 'GET' ? wellKnown(path, event.url.origin) : null;
		if (doc) return json(doc, { headers: { 'access-control-allow-origin': '*' } });
	}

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

	if (path.startsWith('/api/') && !PUBLIC_API.has(path) && !event.locals.session) {
		return json({ error: 'unauthorized' }, { status: 401 });
	}

	return resolve(event);
};

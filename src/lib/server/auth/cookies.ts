import type { Cookies } from '@sveltejs/kit';
import { SESSION_COOKIE, SESSION_MAX_AGE_S } from './sessions';

export const FAMILY_COOKIE = 'misencart_family';

const options = { path: '/', httpOnly: true, secure: true, sameSite: 'lax' } as const;

/** Cookie value "<householdId>.<token>": which family's database holds the session. */
export function setSessionCookie(cookies: Cookies, householdId: number, token: string) {
	// `secure` is relaxed automatically by SvelteKit for http://localhost during development.
	cookies.set(SESSION_COOKIE, `${householdId}.${token}`, { ...options, maxAge: SESSION_MAX_AGE_S });
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, options);
}

/** Tokens are base64url (no dots). A value without a family id is a pre-multi-family cookie. */
export function parseSessionCookie(
	value: string | undefined
): { householdId: number | null; token: string } | null {
	if (!value) return null;
	const dot = value.indexOf('.');
	if (dot < 0) return { householdId: null, token: value };
	const id = Number(value.slice(0, dot));
	return Number.isSafeInteger(id) && id > 0
		? { householdId: id, token: value.slice(dot + 1) }
		: null;
}

/** Remember the family name on this device to prefill the login. */
export function setFamilyCookie(cookies: Cookies, name: string) {
	cookies.set(FAMILY_COOKIE, name, { ...options, maxAge: SESSION_MAX_AGE_S });
}

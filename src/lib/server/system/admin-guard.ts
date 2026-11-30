import { redirect, type Cookies } from '@sveltejs/kit';
import { getSystem } from '../db/index';
import { ADMIN_COOKIE, ADMIN_SESSION_DAYS, getAdminHash, isAdminSession } from './admin';

/** /admin pages: the admin's own session, else to setup (no password yet) or login. */
export function requireAdmin(cookies: Cookies): void {
	const system = getSystem();
	if (!getAdminHash(system)) redirect(303, '/admin/setup');
	if (!isAdminSession(system, cookies.get(ADMIN_COOKIE))) redirect(303, '/admin/login');
}

export function setAdminCookie(cookies: Cookies, token: string) {
	cookies.set(ADMIN_COOKIE, token, {
		path: '/admin',
		httpOnly: true,
		secure: true,
		sameSite: 'strict',
		maxAge: ADMIN_SESSION_DAYS * 86_400
	});
}

export function clearAdminCookie(cookies: Cookies) {
	cookies.delete(ADMIN_COOKIE, {
		path: '/admin',
		httpOnly: true,
		secure: true,
		sameSite: 'strict'
	});
}

import { fail, redirect } from '@sveltejs/kit';
import { verifyPin } from '#lib/server/auth/pin.ts';
import { pinLimiter } from '#lib/server/auth/ratelimit.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import {
	ADMIN_COOKIE,
	createAdminSession,
	getAdminHash,
	isAdminSession
} from '#lib/server/system/admin.ts';
import { setAdminCookie } from '#lib/server/system/admin-guard.ts';
import { t } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

const KEY = 'admin';

export const load: PageServerLoad = ({ cookies }) => {
	const system = getSystem();
	if (!getAdminHash(system)) redirect(303, '/admin/setup');
	if (isAdminSession(system, cookies.get(ADMIN_COOKIE))) redirect(303, '/admin');
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const system = getSystem();
		const stored = getAdminHash(system);
		if (!stored) redirect(303, '/admin/setup');
		const ip = getClientAddress();
		const wait = Math.max(pinLimiter.retryAfter(ip), pinLimiter.retryAfter(KEY));
		if (wait > 0) return fail(429, { error: t.auth.locked(Math.ceil(wait / 60_000)) });

		const password = formString(await request.formData(), 'password');
		if (!password || password.length > 200 || !(await verifyPin(password, stored))) {
			pinLimiter.fail(ip);
			pinLimiter.fail(KEY);
			return fail(400, { error: t.admin.wrongPassword });
		}
		pinLimiter.succeed(ip);
		setAdminCookie(cookies, createAdminSession(system));
		redirect(303, '/admin');
	}
};

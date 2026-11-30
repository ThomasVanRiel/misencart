import { fail, redirect } from '@sveltejs/kit';
import { SETUP_CODE } from '$app/env/private';
import { hashPin } from '#lib/server/auth/pin.ts';
import { pinLimiter } from '#lib/server/auth/ratelimit.ts';
import { checkSetupCode, getSetupCode } from '#lib/server/auth/sessions.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import {
	createAdminSession,
	getAdminHash,
	MIN_ADMIN_PASSWORD,
	setAdminHash
} from '#lib/server/system/admin.ts';
import { setAdminCookie } from '#lib/server/system/admin-guard.ts';
import { nl } from '#lib/i18n/nl.ts';
import type { Actions, PageServerLoad } from './$types';

/** Choosing the admin password, once, with the setup code from the server log. */
export const load: PageServerLoad = () => {
	if (getAdminHash(getSystem())) redirect(303, '/admin/login');
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const system = getSystem();
		if (getAdminHash(system)) redirect(303, '/admin/login');
		const ip = getClientAddress();
		const wait = pinLimiter.retryAfter(ip);
		if (wait > 0) return fail(429, { error: nl.auth.locked(Math.ceil(wait / 60_000)) });

		const form = await request.formData();
		const password = formString(form, 'password');
		if (!checkSetupCode(formString(form, 'code'), getSetupCode(SETUP_CODE))) {
			pinLimiter.fail(ip);
			return fail(400, { error: nl.auth.wrongSetupCode });
		}
		if (password.length < MIN_ADMIN_PASSWORD || password.length > 200)
			return fail(400, { error: nl.admin.passwordTooShort });
		if (password !== formString(form, 'repeat'))
			return fail(400, { error: nl.admin.passwordMismatch });

		setAdminHash(system, await hashPin(password));
		pinLimiter.succeed(ip);
		setAdminCookie(cookies, createAdminSession(system));
		redirect(303, '/admin');
	}
};

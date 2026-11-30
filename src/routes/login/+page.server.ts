import { fail, redirect } from '@sveltejs/kit';
import { setSessionCookie } from '#lib/server/auth/cookies.ts';
import { verifyPin } from '#lib/server/auth/pin.ts';
import { pinLimiter } from '#lib/server/auth/ratelimit.ts';
import { createSession, getPinHash } from '#lib/server/auth/sessions.ts';
import { getDb } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import { nl } from '#lib/i18n/nl.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!getPinHash(getDb())) redirect(303, '/setup');
	if (locals.session) redirect(303, '/');
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const db = getDb();
		const stored = getPinHash(db);
		if (!stored) redirect(303, '/setup');

		const ip = getClientAddress();
		const wait = pinLimiter.retryAfter(ip);
		if (wait > 0) return fail(429, { error: nl.auth.locked(Math.ceil(wait / 60_000)) });

		const pin = formString(await request.formData(), 'pin');
		if (!pin || pin.length > 64 || !(await verifyPin(pin, stored))) {
			pinLimiter.fail(ip);
			const locked = pinLimiter.retryAfter(ip);
			return fail(locked ? 429 : 400, {
				error: locked ? nl.auth.locked(Math.ceil(locked / 60_000)) : nl.auth.wrongPin
			});
		}

		pinLimiter.succeed(ip);
		setSessionCookie(cookies, createSession(db, null, request.headers.get('user-agent')));
		redirect(303, '/who');
	}
};

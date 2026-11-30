import { fail, redirect } from '@sveltejs/kit';
import { SETUP_CODE } from '$app/env/private';
import { setSessionCookie } from '#lib/server/auth/cookies.ts';
import { findOrCreateMember } from '#lib/server/auth/members.ts';
import { hashPin, validatePin } from '#lib/server/auth/pin.ts';
import { pinLimiter } from '#lib/server/auth/ratelimit.ts';
import {
	checkSetupCode,
	createSession,
	getPinHash,
	getSetupCode,
	setPinHash
} from '#lib/server/auth/sessions.ts';
import { getDb } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import { nl } from '#lib/i18n/nl.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (getPinHash(getDb())) redirect(303, '/login');
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const db = getDb();
		if (getPinHash(db)) redirect(303, '/login');

		const ip = getClientAddress();
		const wait = pinLimiter.retryAfter(ip);
		if (wait > 0) return fail(429, { name: '', error: nl.auth.locked(Math.ceil(wait / 60_000)) });

		const form = await request.formData();
		const code = formString(form, 'code');
		const pin = formString(form, 'pin');
		const repeat = formString(form, 'repeat');
		const name = formString(form, 'name').trim();
		const keep = { name };

		if (!checkSetupCode(code, getSetupCode(SETUP_CODE))) {
			pinLimiter.fail(ip);
			return fail(400, { ...keep, error: nl.auth.wrongSetupCode });
		}
		const invalid = validatePin(pin);
		if (invalid) {
			return fail(400, {
				...keep,
				error: invalid === 'too_short' ? nl.auth.pinTooShort : nl.auth.pinTooLong
			});
		}
		if (pin !== repeat) return fail(400, { ...keep, error: nl.auth.pinMismatch });
		if (!name) return fail(400, { ...keep, error: nl.auth.nameRequired });

		setPinHash(db, await hashPin(pin));
		pinLimiter.succeed(ip);
		const memberId = findOrCreateMember(db, name);
		setSessionCookie(cookies, createSession(db, memberId, request.headers.get('user-agent')));
		redirect(303, '/');
	}
};

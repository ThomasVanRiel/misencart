import { fail, redirect } from '@sveltejs/kit';
import { FAMILY_COOKIE, setFamilyCookie, setSessionCookie } from '#lib/server/auth/cookies.ts';
import { hashPin, verifyPin } from '#lib/server/auth/pin.ts';
import { pinLimiter } from '#lib/server/auth/ratelimit.ts';
import { createSession, getPinHash } from '#lib/server/auth/sessions.ts';
import { dbFor, getSystem } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import { findHouseholdByName, listHouseholds } from '#lib/server/system/households.ts';
import { currentLocale, t } from '#lib/i18n/index.ts';
import { localizePath } from '#lib/paths.ts';
import type { Actions, PageServerLoad } from './$types';

/** Compared against for unknown family names, so timing doesn't reveal which families exist. */
let dummyHash: Promise<string> | undefined;

export const load: PageServerLoad = ({ locals, cookies }) => {
	if (!listHouseholds(getSystem()).length) redirect(303, '/setup');
	if (locals.session) redirect(303, '/');
	return { family: cookies.get(FAMILY_COOKIE) ?? '' };
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();
		const family = formString(form, 'family').trim();
		const pin = formString(form, 'pin');
		const keep = { family };

		const ip = getClientAddress();
		const household = family ? findHouseholdByName(getSystem(), family) : undefined;
		const familyKey = household ? `family:${household.id}` : null;
		const wait = Math.max(
			pinLimiter.retryAfter(ip),
			familyKey ? pinLimiter.retryAfter(familyKey) : 0
		);
		if (wait > 0) return fail(429, { ...keep, error: t.auth.locked(Math.ceil(wait / 60_000)) });

		const db = household ? dbFor(household) : null;
		const stored = db ? getPinHash(db) : undefined;
		dummyHash ??= hashPin('not-a-real-code');
		const ok =
			!!pin && pin.length <= 64 && (await verifyPin(pin, stored ?? (await dummyHash))) && !!stored;

		if (!ok || !household || !db) {
			pinLimiter.fail(ip);
			if (familyKey) pinLimiter.fail(familyKey);
			const locked = Math.max(
				pinLimiter.retryAfter(ip),
				familyKey ? pinLimiter.retryAfter(familyKey) : 0
			);
			return fail(locked ? 429 : 400, {
				...keep,
				error: locked ? t.auth.locked(Math.ceil(locked / 60_000)) : t.auth.wrongFamilyOrPin
			});
		}

		pinLimiter.succeed(ip);
		setSessionCookie(
			cookies,
			household.id,
			createSession(db, null, request.headers.get('user-agent'))
		);
		setFamilyCookie(cookies, household.name);
		redirect(303, localizePath('/who', currentLocale()));
	}
};

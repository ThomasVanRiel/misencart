import { fail, redirect } from '@sveltejs/kit';
import { DATA_DIR, SETUP_CODE } from '$app/env/private';
import { setFamilyCookie, setSessionCookie } from '#lib/server/auth/cookies.ts';
import { findOrCreateMember } from '#lib/server/auth/members.ts';
import { hashPin, validatePin } from '#lib/server/auth/pin.ts';
import { pinLimiter } from '#lib/server/auth/ratelimit.ts';
import {
	checkSetupCode,
	createSession,
	getSetupCode,
	setPinHash
} from '#lib/server/auth/sessions.ts';
import { dbFor, getSystem } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import {
	createHousehold,
	findInvite,
	HouseholdError,
	listHouseholds,
	useInvite
} from '#lib/server/system/households.ts';
import { t } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

/**
 * Two ways in: the very first family on a fresh install (setup code from the server log), or a
 * new family invited by the admin (one-time link).
 */
function mode(
	url: URL
): { kind: 'first' } | { kind: 'invite'; inviteId: number } | { kind: 'none' } {
	const system = getSystem();
	if (!listHouseholds(system).length) return { kind: 'first' };
	const invite = findInvite(system, url.searchParams.get('invite') ?? '');
	return invite ? { kind: 'invite', inviteId: invite.id } : { kind: 'none' };
}

export const load: PageServerLoad = ({ url }) => {
	const m = mode(url);
	if (m.kind === 'none' && !url.searchParams.has('invite')) redirect(303, '/login');
	return { kind: m.kind };
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress, locals }) => {
		const m = mode(url);
		if (m.kind === 'none') return fail(400, { family: '', name: '', error: t.auth.inviteInvalid });

		const ip = getClientAddress();
		const wait = pinLimiter.retryAfter(ip);
		if (wait > 0)
			return fail(429, { family: '', name: '', error: t.auth.locked(Math.ceil(wait / 60_000)) });

		const form = await request.formData();
		const family = formString(form, 'family').trim();
		const pin = formString(form, 'pin');
		const repeat = formString(form, 'repeat');
		const name = formString(form, 'name').trim();
		const keep = { family, name };

		if (m.kind === 'first' && !checkSetupCode(formString(form, 'code'), getSetupCode(SETUP_CODE))) {
			pinLimiter.fail(ip);
			return fail(400, { ...keep, error: t.auth.wrongSetupCode });
		}
		if (!family) return fail(400, { ...keep, error: t.auth.familyRequired });
		const invalid = validatePin(pin);
		if (invalid) {
			return fail(400, {
				...keep,
				error: invalid === 'too_short' ? t.auth.pinTooShort : t.auth.pinTooLong
			});
		}
		if (pin !== repeat) return fail(400, { ...keep, error: t.auth.pinMismatch });
		if (!name) return fail(400, { ...keep, error: t.auth.nameRequired });

		let household;
		try {
			household = createHousehold(getSystem(), DATA_DIR, family, {
				isAdmin: m.kind === 'first',
				// the family's names start in the language of the device that creates it
				language: locals.locale
			});
		} catch (e) {
			if (e instanceof HouseholdError) return fail(400, { ...keep, error: t.auth.familyTaken });
			throw e;
		}
		if (m.kind === 'invite') useInvite(getSystem(), m.inviteId, household.id);

		const db = dbFor(household);
		setPinHash(db, await hashPin(pin));
		pinLimiter.succeed(ip);
		const memberId = findOrCreateMember(db, name);
		setSessionCookie(
			cookies,
			household.id,
			createSession(db, memberId, request.headers.get('user-agent'))
		);
		setFamilyCookie(cookies, household.name);
		redirect(303, '/');
	}
};

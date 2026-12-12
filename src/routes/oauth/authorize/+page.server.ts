/**
 * OAuth consent: a signed-in family member lets an assistant in. They choose who it acts as
 * and what it may do; the client then gets an ordinary API token for this family.
 */
import { fail, redirect } from '@sveltejs/kit';
import { setNextCookie } from '#lib/server/auth/cookies.ts';
import { currentLocale } from '#lib/i18n/index.ts';
import { localizePath } from '#lib/paths.ts';
import { listMembers } from '#lib/server/auth/members.ts';
import {
	authorizeTarget,
	codes,
	OAuthError,
	parseAuthorizeRequest,
	redirectWith,
	UntrustedRedirect,
	type AuthorizeRequest
} from '#lib/server/auth/oauth.ts';
import { MAX_LABEL_LENGTH } from '#lib/server/auth/tokens.ts';
import { API_TOKEN_SCOPES, type ApiTokenScope } from '#lib/server/db/schema.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import { t } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

/** Back to the client's registered redirect URI (and nowhere else). */
function back(
	target: { redirectUri: string; state: string | null },
	url: URL,
	values: Record<string, string>
): never {
	redirect(303, redirectWith(target, url.origin, values), {
		external: [new URL(target.redirectUri).origin]
	});
}

/**
 * The validated request, or what to do instead: show "doesn't work" (unknown client or
 * redirect) or send the error back to the client.
 */
function check(url: URL): AuthorizeRequest | { invalid: true } {
	const system = getSystem();
	let target;
	try {
		target = authorizeTarget(system, url.searchParams);
	} catch (e) {
		if (e instanceof UntrustedRedirect) return { invalid: true };
		throw e;
	}
	try {
		return parseAuthorizeRequest(system, url.searchParams, url.origin);
	} catch (e) {
		if (!(e instanceof OAuthError)) throw e;
		back(target, url, { error: e.code, error_description: e.description });
	}
}

/** Signed in with a member chosen, or off to the login (and back here afterwards). */
function signedIn(locals: App.Locals, cookies: Parameters<PageServerLoad>[0]['cookies'], url: URL) {
	const { session, household, db } = locals;
	if (!session || !household || !db) {
		setNextCookie(cookies, url.pathname + url.search);
		redirect(303, '/login');
	}
	if (!session.memberId) {
		setNextCookie(cookies, url.pathname + url.search);
		redirect(303, localizePath('/who', currentLocale()));
	}
	return { memberId: session.memberId, household, db };
}

export const load: PageServerLoad = ({ url, locals, cookies, setHeaders }) => {
	// never inside someone else's frame (clickjacking the Toestaan button)
	setHeaders({
		'x-frame-options': 'DENY',
		'content-security-policy': "frame-ancestors 'none'",
		// not no-referrer: that makes the browser send `Origin: null` with the form
		'referrer-policy': 'same-origin',
		'cache-control': 'no-store'
	});
	const req = check(url);
	if ('invalid' in req) return { invalid: true as const };
	const { memberId, household, db } = signedIn(locals, cookies, url);
	return {
		invalid: false as const,
		client: req.clientName,
		family: household.name,
		returnHost: new URL(req.redirectUri).host,
		scope: req.scope,
		members: listMembers(db),
		me: memberId,
		maxLabel: MAX_LABEL_LENGTH
	};
};

export const actions: Actions = {
	approve: async ({ request, url, locals, cookies }) => {
		const req = check(url);
		if ('invalid' in req) return fail(400, { error: t.oauth.invalid });
		const { memberId: me, household, db } = signedIn(locals, cookies, url);
		const form = await request.formData();
		const label =
			formString(form, 'label').trim().slice(0, MAX_LABEL_LENGTH) ||
			req.clientName ||
			t.oauth.defaultLabel;
		const memberId = Number(formString(form, 'member')) || me;
		if (!listMembers(db).some((m) => m.id === memberId)) {
			return fail(400, { error: t.common.failed });
		}
		const raw = formString(form, 'scope');
		const scope: ApiTokenScope = (API_TOKEN_SCOPES as readonly string[]).includes(raw)
			? (raw as ApiTokenScope)
			: req.scope;
		const code = codes.issue({
			clientId: req.clientId,
			redirectUri: req.redirectUri,
			codeChallenge: req.codeChallenge,
			householdId: household.id,
			approvedBy: me,
			memberId,
			scope,
			label,
			locale: locals.locale
		});
		back(req, url, { code });
	},
	deny: ({ url, locals, cookies }) => {
		const req = check(url);
		if ('invalid' in req) return fail(400, { error: t.oauth.invalid });
		signedIn(locals, cookies, url);
		back(req, url, { error: 'access_denied' });
	}
};

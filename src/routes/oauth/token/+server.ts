/**
 * Token endpoint: exchange an authorization code (with PKCE) for an API token in the family
 * that approved it. Called by the client's server, without cookies; exempt from the hook's
 * cross-site form check for that reason.
 */
import { json } from '@sveltejs/kit';
import { createToken, tokenLimiter } from '#lib/server/auth/tokens.ts';
import { dbFor, getSystem } from '#lib/server/db/index.ts';
import {
	clientCredentials,
	codes,
	markClientUsed,
	OAuthError,
	redeemCode
} from '#lib/server/auth/oauth.ts';
import { findHousehold } from '#lib/server/system/households.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import type { RequestHandler } from './$types';

const noStore = { 'cache-control': 'no-store', pragma: 'no-cache' };

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
	const ip = getClientAddress();
	const wait = tokenLimiter.retryAfter(ip);
	if (wait > 0) {
		return json(
			{ error: 'invalid_request', error_description: 'too many attempts' },
			{ status: 429, headers: { ...noStore, 'retry-after': String(Math.ceil(wait / 1000)) } }
		);
	}
	try {
		let form: FormData;
		try {
			form = await request.formData();
		} catch {
			throw new OAuthError('invalid_request', 'expected application/x-www-form-urlencoded');
		}
		const get = (k: string) => {
			const v = form.get(k);
			return typeof v === 'string' && v ? v : null;
		};
		const { clientId, clientSecret } = clientCredentials(request.headers.get('authorization'), {
			clientId: get('client_id'),
			clientSecret: get('client_secret')
		});
		const system = getSystem();
		const grant = redeemCode(
			system,
			codes,
			{
				grantType: get('grant_type'),
				code: get('code'),
				redirectUri: get('redirect_uri'),
				codeVerifier: get('code_verifier'),
				clientId,
				clientSecret,
				resource: get('resource')
			},
			url.origin
		);
		const household = findHousehold(system, grant.householdId);
		if (!household || household.disabledAt) {
			throw new OAuthError('invalid_grant', 'family not available');
		}
		let token: string;
		try {
			({ token } = createToken(dbFor(household), { memberId: grant.approvedBy }, household.id, {
				label: grant.label,
				memberId: grant.memberId,
				scope: grant.scope,
				locale: grant.locale
			}));
		} catch (e) {
			// the member was removed between approving and redeeming
			if (e instanceof MutationError) throw new OAuthError('invalid_grant', e.message);
			throw e;
		}
		markClientUsed(system, grant.clientId);
		tokenLimiter.succeed(ip);
		return json(
			{ access_token: token, token_type: 'Bearer', scope: grant.scope },
			{ headers: noStore }
		);
	} catch (e) {
		if (!(e instanceof OAuthError)) throw e;
		if (e.code === 'invalid_grant' || e.code === 'invalid_client') tokenLimiter.fail(ip);
		const headers: Record<string, string> = { ...noStore };
		if (e.status === 401) headers['www-authenticate'] = 'Basic realm="misencart"';
		return json(e, { status: e.status, headers });
	}
};

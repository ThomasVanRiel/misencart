/** RFC 7591 dynamic client registration (no sign-in; rate-limited per IP). */
import { json } from '@sveltejs/kit';
import { getSystem } from '#lib/server/db/index.ts';
import { OAuthError, registerClient, registerLimiter } from '#lib/server/auth/oauth.ts';
import type { RequestHandler } from './$types';

const MAX_BODY = 10_000;

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const ip = getClientAddress();
	const wait = registerLimiter.retryAfter(ip);
	if (wait > 0) {
		return json(
			{ error: 'too_many_requests' },
			{ status: 429, headers: { 'retry-after': String(Math.ceil(wait / 1000)) } }
		);
	}
	registerLimiter.fail(ip); // every registration counts
	const text = await request.text();
	try {
		if (text.length > MAX_BODY) throw new OAuthError('invalid_client_metadata', 'too large');
		let body: unknown;
		try {
			body = JSON.parse(text);
		} catch {
			throw new OAuthError('invalid_client_metadata', 'expected JSON');
		}
		return json(registerClient(getSystem(), body), {
			status: 201,
			headers: { 'cache-control': 'no-store' }
		});
	} catch (e) {
		if (e instanceof OAuthError) return json(e, { status: e.status });
		throw e;
	}
};

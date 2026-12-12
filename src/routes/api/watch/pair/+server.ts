/**
 * A watch starts pairing (docs/WATCH.md): it gets a short code to show and a secret to poll
 * with. No sign-in; rate-limited per IP. A member enters the code under Settings → Connections.
 */
import { json } from '@sveltejs/kit';
import {
	cleanDeviceName,
	formatCode,
	pairings,
	pairStartLimiter
} from '#lib/server/auth/pairing.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
	const ip = getClientAddress();
	const wait = pairStartLimiter.retryAfter(ip);
	if (wait > 0) {
		return json(
			{ error: 'too many attempts' },
			{ status: 429, headers: { 'retry-after': String(Math.ceil(wait / 1000)) } }
		);
	}
	pairStartLimiter.fail(ip); // every start counts
	const body: unknown = await request.json().catch(() => null);
	const started = pairings.start(cleanDeviceName((body as { device?: unknown } | null)?.device));
	if (!started) return json({ error: 'busy' }, { status: 503, headers: { 'retry-after': '60' } });
	const code = formatCode(started.userCode);
	return json(
		{
			code,
			deviceCode: started.deviceCode,
			expiresIn: started.expiresIn,
			interval: started.interval,
			// opened on the phone from the watch: Connections with the code filled in
			approveUrl: `${url.origin}/connections?code=${encodeURIComponent(code)}#watch`
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};

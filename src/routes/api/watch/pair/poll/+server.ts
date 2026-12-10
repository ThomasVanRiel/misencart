/**
 * The pairing watch asks whether its code was entered (docs/WATCH.md). Answers
 * `{ status: 'pending' | 'expired' }`, or once `{ status: 'approved', token, member, family }`.
 * The device code is a long secret, so there is nothing to guess here.
 */
import { error, json } from '@sveltejs/kit';
import { pairings } from '#lib/server/auth/pairing.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const body: unknown = await request.json().catch(() => null);
	const deviceCode = (body as { deviceCode?: unknown } | null)?.deviceCode;
	if (typeof deviceCode !== 'string' || deviceCode.length > 100) error(400, 'deviceCode needed');
	return json(pairings.poll(deviceCode), { headers: { 'cache-control': 'no-store' } });
};

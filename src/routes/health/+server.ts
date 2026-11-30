import { json } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { getSystem } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

/** Liveness + database check for Docker and the reverse proxy. Unauthenticated on purpose. */
export const GET: RequestHandler = () => {
	const headers = { 'cache-control': 'no-store' };
	try {
		getSystem().get(sql`select 1`);
		return json({ status: 'ok' }, { headers });
	} catch {
		return json({ status: 'error', db: 'unavailable' }, { status: 503, headers });
	}
};

/**
 * A few numbers for a dashboard such as gethomepage.dev (docs/ASSISTANTS.md). The hook has checked
 * the API token (`api-key` or `Authorization: Bearer`); cookies don't work here. Any scope.
 */
import { json } from '@sveltejs/kit';
import { forMcp } from '#lib/server/auth/api.ts';
import { getSummary } from '#lib/server/mcp/summary.ts';
import { toIsoDate } from '#lib/week.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) => {
	const { db } = forMcp(locals);
	return json(getSummary(db, toIsoDate(new Date())), {
		headers: { 'cache-control': 'no-store' }
	});
};

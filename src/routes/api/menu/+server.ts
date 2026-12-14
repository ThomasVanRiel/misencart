/**
 * Which days already have a meal, for the "Put on the menu" sheet on a recipe: free days stand
 * out there. `from` is the device's today, so the sheet starts on the right day in any time zone.
 */
import { error, json } from '@sveltejs/kit';
import { forApi } from '#lib/server/auth/api.ts';
import { menuDays } from '#lib/server/week/week.ts';
import { isIsoDate } from '#lib/week.ts';
import type { RequestHandler } from './$types';

const MAX_DAYS = 31;

export const GET: RequestHandler = ({ url, locals }) => {
	const { db } = forApi(locals);
	const from = url.searchParams.get('from');
	const days = Number(url.searchParams.get('days') ?? 14);
	if (!isIsoDate(from) || !Number.isInteger(days) || days < 1 || days > MAX_DAYS) error(400);
	return json({ days: menuDays(db, from, days) }, { headers: { 'cache-control': 'no-store' } });
};

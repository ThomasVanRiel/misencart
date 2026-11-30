import { requireMember } from '#lib/server/auth/guard.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getWeekView } from '#lib/server/week/week.ts';
import { toIsoDate } from '#lib/week.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, depends }) => {
	const session = requireMember(locals.session);
	depends('app:list');
	// "today" in the household's time zone (TZ env var in docker-compose.yml)
	return { week: getWeekView(getDb(), toIsoDate(new Date())), memberId: session.memberId };
};

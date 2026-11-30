import { requireMember } from '#lib/server/auth/guard.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getWeekView } from '#lib/server/week/week.ts';
import { pruneExpiries } from '#lib/server/week/expiry.ts';
import { mondayOf, toIsoDate } from '#lib/week.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, depends }) => {
	const session = requireMember(locals.session);
	depends('app:list');
	// "today" in the household's time zone (TZ env var in docker-compose.yml)
	const db = getDb();
	const today = toIsoDate(new Date());
	// week rollover: dates from before this week are no longer relevant
	db.transaction((tx) => pruneExpiries(tx, mondayOf(today)));
	return { week: getWeekView(db, today), memberId: session.memberId };
};

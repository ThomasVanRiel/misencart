import { requireMember } from '#lib/server/auth/guard.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getCatalog } from '#lib/server/list/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requireMember(locals.session);
	return { catalog: getCatalog(getDb()) };
};

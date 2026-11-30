import { requireMember } from '#lib/server/auth/guard.ts';
import { getCatalog } from '#lib/server/list/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const { db } = requireMember(locals);
	return { catalog: getCatalog(db) };
};

import { eq } from 'drizzle-orm';
import { requireMember } from '#lib/server/auth/guard.ts';
import { lists } from '#lib/server/db/schema.ts';
import { getCheckView } from '#lib/server/recipes/check.ts';
import { syncFamily } from '#lib/server/sharing/sync.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const { db, household } = requireMember(locals);
	syncFamily(household.id, db);
	// Recipe ingredients go on the weekly list.
	const weekly = db.select({ id: lists.id }).from(lists).where(eq(lists.kind, 'weekly')).get()!;
	return { listId: weekly.id, check: getCheckView(db, weekly.id) };
};

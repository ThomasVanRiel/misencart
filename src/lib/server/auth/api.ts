import { error } from '@sveltejs/kit';
import type { Db } from '../db/client';
import type { Actor } from '../list/mutations';

/** For API handlers (the hook already answered 401 without a session). */
export function forApi(locals: App.Locals): { db: Db; householdId: number; actor: Actor } {
	if (!locals.session || !locals.household || !locals.db) error(401);
	return {
		db: locals.db,
		householdId: locals.household.id,
		actor: { memberId: locals.session.memberId }
	};
}

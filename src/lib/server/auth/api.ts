import { error } from '@sveltejs/kit';
import type { Db } from '../db/client';
import type { Actor } from '../list/mutations';
import type { TokenInfo } from './tokens';

/** For API handlers (the hook already answered 401 without a session). */
export function forApi(locals: App.Locals): { db: Db; householdId: number; actor: Actor } {
	if (!locals.session || !locals.household || !locals.db) error(401);
	return {
		db: locals.db,
		householdId: locals.household.id,
		actor: { memberId: locals.session.memberId }
	};
}

/** For /mcp (the hook already answered 401 without a valid API token). */
export function forMcp(locals: App.Locals): {
	db: Db;
	householdId: number;
	actor: Actor;
	token: TokenInfo;
} {
	if (!locals.apiToken || !locals.household || !locals.db) error(401);
	return {
		db: locals.db,
		householdId: locals.household.id,
		actor: { memberId: locals.apiToken.memberId, tokenId: locals.apiToken.id },
		token: locals.apiToken
	};
}

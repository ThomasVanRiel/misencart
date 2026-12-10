import { error } from '@sveltejs/kit';
import type { Db } from '../db/client';
import type { ApiTokenScope } from '../db/schema';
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

/**
 * For /mcp, /api/add and /api/summary (the hook already answered 401 without a valid API token,
 * and 403 for a watch's token).
 */
export function forMcp(locals: App.Locals): {
	db: Db;
	householdId: number;
	actor: Actor;
	token: TokenInfo & { scope: ApiTokenScope };
} {
	const token = locals.apiToken;
	if (!token || !locals.household || !locals.db) error(401);
	if (token.scope === 'shop') error(403);
	return {
		db: locals.db,
		householdId: locals.household.id,
		actor: { memberId: token.memberId, tokenId: token.id },
		token: { ...token, scope: token.scope }
	};
}

/** For /api/watch/* (the hook already checked the token: scope `shop` or `full`). */
export function forWatch(locals: App.Locals): { db: Db; householdId: number; actor: Actor } {
	const token = locals.apiToken;
	if (!token || !locals.household || !locals.db) error(401);
	if (token.scope !== 'shop' && token.scope !== 'full') error(403);
	return {
		db: locals.db,
		householdId: locals.household.id,
		actor: { memberId: token.memberId, tokenId: token.id }
	};
}

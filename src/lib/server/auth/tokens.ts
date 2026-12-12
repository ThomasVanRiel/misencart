/**
 * API tokens for agents (MCP). One labelled token per agent, acting as a family member, with a
 * scope. Only a hash is stored; the token is shown once. Format: `mc_<familyId>_<secret>`, so
 * the hook finds the family's database without scanning every family.
 */
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client';
import type { Locale } from '../../i18n/locales';
import { apiTokens, members, type ApiTokenScope } from '../db/schema';
import { logEvent, MutationError, type Actor } from '../list/mutations';
import { PinLimiter } from './ratelimit';

export const TOKEN_PREFIX = 'mc_';
export const MAX_LABEL_LENGTH = 60;
/** Update last_used_at at most this often. */
export const TOKEN_TOUCH_MS = 24 * 60 * 60 * 1000;

export interface TokenInfo {
	id: number;
	label: string;
	memberId: number;
	memberName: string;
	scope: ApiTokenScope;
	locale: Locale;
	createdAt: string;
	lastUsedAt: string | null;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Wrong or revoked tokens count here, so tokens can't be guessed. */
export const tokenLimiter = new PinLimiter();

/** The family id in a token, or null when it isn't one of ours. Does not check the secret. */
export function parseToken(token: string): { householdId: number } | null {
	const m = /^mc_(\d{1,9})_([A-Za-z0-9_-]{43})$/.exec(token);
	if (!m) return null;
	const householdId = Number(m[1]);
	return householdId > 0 ? { householdId } : null;
}

/**
 * Header for the token, for clients that can't set `Authorization` themselves (Claude Code
 * reserves it for its own sign-in).
 */
export const TOKEN_HEADER = 'api-key';

/** The bearer token from an Authorization header, if any. */
export function bearerToken(header: string | null): string | null {
	const m = /^Bearer\s+(\S+)\s*$/i.exec(header ?? '');
	return m ? m[1] : null;
}

/** The token from `api-key` or `Authorization: Bearer`; never from the URL. */
export function requestToken(headers: Headers): string | null {
	return headers.get(TOKEN_HEADER)?.trim() || bearerToken(headers.get('authorization'));
}

/** Create a token; returns it (shown once) and its id. Only the hash is stored. */
export function createToken(
	db: Db,
	actor: Actor,
	householdId: number,
	input: { label: string; memberId: number; scope: ApiTokenScope; locale: Locale }
): { id: number; token: string } {
	const label = input.label.trim().slice(0, MAX_LABEL_LENGTH);
	if (!label) throw new MutationError(400, 'label needed');
	const token = `${TOKEN_PREFIX}${householdId}_${randomBytes(32).toString('base64url')}`;
	return db.transaction((tx) => {
		const member = tx
			.select({ id: members.id })
			.from(members)
			.where(eq(members.id, input.memberId))
			.get();
		if (!member) throw new MutationError(404, 'member not found');
		const id = tx
			.insert(apiTokens)
			.values({
				label,
				memberId: input.memberId,
				scope: input.scope,
				locale: input.locale,
				tokenHash: hashToken(token)
			})
			.returning({ id: apiTokens.id })
			.get().id;
		logEvent(tx, actor, 'api_token_created', {
			payload: { tokenId: id, label, memberId: input.memberId, scope: input.scope }
		});
		return { id, token };
	});
}

/** The active token row for this token, or null (unknown or revoked). */
export function verifyToken(db: Db, token: string): TokenInfo | null {
	if (!parseToken(token)) return null;
	return (
		db
			.select({
				id: apiTokens.id,
				label: apiTokens.label,
				memberId: apiTokens.memberId,
				memberName: members.name,
				scope: apiTokens.scope,
				locale: apiTokens.locale,
				createdAt: apiTokens.createdAt,
				lastUsedAt: apiTokens.lastUsedAt
			})
			.from(apiTokens)
			.innerJoin(members, eq(members.id, apiTokens.memberId))
			.where(and(eq(apiTokens.tokenHash, hashToken(token)), isNull(apiTokens.revokedAt)))
			.get() ?? null
	);
}

/**
 * Resolve a bearer token to its family, that family's database and the token row. The family
 * comes from the token's prefix, and the token must exist in *that* family's database, so a
 * token can never reach another family. Disabled families are rejected.
 */
export function authenticateToken<H extends { id: number; disabledAt: string | null }>(
	token: string,
	findHousehold: (id: number) => H | undefined,
	openDb: (household: H) => Db
): { household: H; db: Db; token: TokenInfo } | null {
	const parsed = parseToken(token);
	if (!parsed) return null;
	const household = findHousehold(parsed.householdId);
	if (!household || household.disabledAt || household.id !== parsed.householdId) return null;
	const db = openDb(household);
	const info = verifyToken(db, token);
	return info ? { household, db, token: info } : null;
}

/** Record use, at most once per TOKEN_TOUCH_MS. Returns whether it wrote. */
export function touchToken(db: Db, token: TokenInfo, now = new Date()): boolean {
	if (token.lastUsedAt && now.getTime() - Date.parse(token.lastUsedAt) < TOKEN_TOUCH_MS)
		return false;
	db.update(apiTokens)
		.set({ lastUsedAt: now.toISOString() })
		.where(eq(apiTokens.id, token.id))
		.run();
	return true;
}

/** Active tokens, newest first. */
export function listTokens(db: Db): TokenInfo[] {
	return db
		.select({
			id: apiTokens.id,
			label: apiTokens.label,
			memberId: apiTokens.memberId,
			memberName: members.name,
			scope: apiTokens.scope,
			locale: apiTokens.locale,
			createdAt: apiTokens.createdAt,
			lastUsedAt: apiTokens.lastUsedAt
		})
		.from(apiTokens)
		.innerJoin(members, eq(members.id, apiTokens.memberId))
		.where(isNull(apiTokens.revokedAt))
		.orderBy(desc(apiTokens.id))
		.all();
}

/** Revoke: the row stays for the audit trail; the token stops working on the next request. */
export function revokeToken(db: Db, actor: Actor, id: number): void {
	db.transaction((tx) => {
		const changed = tx
			.update(apiTokens)
			.set({ revokedAt: new Date().toISOString() })
			.where(and(eq(apiTokens.id, id), isNull(apiTokens.revokedAt)))
			.run().changes;
		if (changed) logEvent(tx, actor, 'api_token_revoked', { payload: { tokenId: id } });
	});
}

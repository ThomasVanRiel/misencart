import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { migrateDb, openDb, type Db } from '../db/client';
import { apiTokens, events, members } from '../db/schema';
import { PinLimiter } from './ratelimit';
import {
	authenticateToken,
	bearerToken,
	requestToken,
	createToken,
	listTokens,
	parseToken,
	revokeToken,
	touchToken,
	TOKEN_TOUCH_MS,
	verifyToken
} from './tokens';

function family(): { db: Db; lies: number } {
	const db = openDb(':memory:');
	migrateDb(db);
	const lies = db.insert(members).values({ name: 'Lies' }).returning().get().id;
	return { db, lies };
}

describe('api tokens', () => {
	it('returns the token once and stores only its hash', () => {
		const { db, lies } = family();
		const { id, token } = createToken(db, { memberId: lies }, 7, {
			label: '  Home Assistant ',
			memberId: lies,
			scope: 'add',
			locale: 'nl'
		});
		expect(token).toMatch(/^mc_7_[\w-]{43}$/);
		const row = db.select().from(apiTokens).where(eq(apiTokens.id, id)).get()!;
		expect(row.label).toBe('Home Assistant');
		expect(row.tokenHash).not.toContain(token.slice(5));
		expect(JSON.stringify(db.select().from(events).all())).not.toContain(token.slice(5));
		expect(verifyToken(db, token)).toMatchObject({
			id,
			memberId: lies,
			memberName: 'Lies',
			scope: 'add',
			locale: 'nl'
		});
		expect(listTokens(db).map((t) => t.label)).toEqual(['Home Assistant']);
		expect(
			db
				.select({ type: events.type })
				.from(events)
				.all()
				.map((e) => e.type)
		).toEqual(['api_token_created']);
	});

	it('rejects wrong, malformed and revoked tokens', () => {
		const { db, lies } = family();
		const { id, token } = createToken(db, { memberId: lies }, 1, {
			label: 'Claude',
			memberId: lies,
			scope: 'full',
			locale: 'en'
		});
		expect(verifyToken(db, token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A'))).toBeNull();
		expect(verifyToken(db, 'nonsense')).toBeNull();
		revokeToken(db, { memberId: lies }, id);
		expect(verifyToken(db, token)).toBeNull();
		expect(listTokens(db)).toEqual([]);
		// kept for the audit trail
		expect(db.select().from(apiTokens).get()?.revokedAt).toBeTruthy();
		revokeToken(db, { memberId: lies }, id); // idempotent: one event
		expect(db.select().from(events).where(eq(events.type, 'api_token_revoked')).all()).toHaveLength(
			1
		);
	});

	it('needs a label and an existing member', () => {
		const { db, lies } = family();
		expect(() =>
			createToken(db, { memberId: lies }, 1, {
				label: ' ',
				memberId: lies,
				scope: 'full',
				locale: 'en'
			})
		).toThrow();
		expect(() =>
			createToken(db, { memberId: lies }, 1, {
				label: 'x',
				memberId: 999,
				scope: 'full',
				locale: 'en'
			})
		).toThrow();
	});

	it('parses the family prefix and the bearer header', () => {
		expect(parseToken(`mc_12_${'a'.repeat(43)}`)).toEqual({ householdId: 12 });
		expect(parseToken(`mc_0_${'a'.repeat(43)}`)).toBeNull();
		expect(parseToken(`mc_12_${'a'.repeat(42)}`)).toBeNull();
		expect(parseToken(`xx_12_${'a'.repeat(43)}`)).toBeNull();
		expect(bearerToken('Bearer abc')).toBe('abc');
		expect(bearerToken('bearer  abc ')).toBe('abc');
		expect(bearerToken('Basic abc')).toBeNull();
		expect(bearerToken(null)).toBeNull();
		expect(requestToken(new Headers({ 'api-key': ' abc ' }))).toBe('abc');
		expect(requestToken(new Headers({ authorization: 'Bearer abc' }))).toBe('abc');
		expect(requestToken(new Headers())).toBeNull();
	});

	it('touches last_used_at at most daily', () => {
		const { db, lies } = family();
		const { token } = createToken(db, { memberId: lies }, 1, {
			label: 'x',
			memberId: lies,
			scope: 'read',
			locale: 'en'
		});
		const t0 = new Date('2026-12-01T10:00:00Z');
		expect(touchToken(db, verifyToken(db, token)!, t0)).toBe(true);
		const later = new Date(t0.getTime() + TOKEN_TOUCH_MS - 1000);
		expect(touchToken(db, verifyToken(db, token)!, later)).toBe(false);
		const next = new Date(t0.getTime() + TOKEN_TOUCH_MS + 1000);
		expect(touchToken(db, verifyToken(db, token)!, next)).toBe(true);
		expect(verifyToken(db, token)?.lastUsedAt).toBe(next.toISOString());
	});

	it("never lets a family's token reach another family", () => {
		const a = family();
		const b = family();
		const households = [
			{ id: 1, disabledAt: null as string | null, db: a.db },
			{ id: 2, disabledAt: null as string | null, db: b.db }
		];
		const find = (id: number) => households.find((h) => h.id === id);
		const open = (h: (typeof households)[number]) => h.db;

		const { token } = createToken(a.db, { memberId: a.lies }, 1, {
			label: 'A',
			memberId: a.lies,
			scope: 'full',
			locale: 'en'
		});
		expect(authenticateToken(token, find, open)?.db).toBe(a.db);
		// same secret, other family's prefix: not in B's database
		const forged = token.replace(/^mc_1_/, 'mc_2_');
		expect(authenticateToken(forged, find, open)).toBeNull();
		// unknown family
		expect(authenticateToken(token.replace(/^mc_1_/, 'mc_3_'), find, open)).toBeNull();
		// disabled family
		households[0].disabledAt = '2026-12-01T00:00:00Z';
		expect(authenticateToken(token, find, open)).toBeNull();
	});

	it("stores a watch's shop-mode token like any other", () => {
		const { db, lies } = family();
		const { token } = createToken(db, { memberId: lies }, 1, {
			label: 'Pixel Watch 3',
			memberId: lies,
			scope: 'shop',
			locale: 'nl'
		});
		expect(verifyToken(db, token)).toMatchObject({ label: 'Pixel Watch 3', scope: 'shop' });
		expect(listTokens(db).map((t) => t.scope)).toEqual(['shop']);
	});

	it('locks out an IP after repeated bad tokens', () => {
		const limiter = new PinLimiter();
		const now = Date.now();
		for (let i = 0; i < 5; i++) limiter.fail('1.2.3.4', now);
		expect(limiter.retryAfter('1.2.3.4', now)).toBeGreaterThan(0);
		expect(limiter.retryAfter('5.6.7.8', now)).toBe(0);
	});
});

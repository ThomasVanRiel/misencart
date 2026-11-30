import { describe, expect, it } from 'vitest';
import { migrateDb, openDb } from '../db/client';
import { members, sessions } from '../db/schema';
import {
	checkSetupCode,
	createSession,
	deleteAllSessions,
	deleteSession,
	getPinHash,
	getSession,
	pruneSessions,
	setPinHash,
	setSessionMember,
	touchSession
} from './sessions';

function freshDb() {
	const db = openDb(':memory:');
	migrateDb(db);
	return db;
}

describe('sessions', () => {
	it('stores only a hash of the token and finds the session by token', () => {
		const db = freshDb();
		const token = createSession(db, null, 'Test UA');
		expect(token).toMatch(/^[\w-]{43}$/);
		const row = db.select().from(sessions).get()!;
		expect(row.tokenHash).not.toContain(token);
		expect(getSession(db, token)).toMatchObject({ memberId: null, memberName: null });
		expect(getSession(db, token + 'x')).toBeNull();
		expect(getSession(db, undefined)).toBeNull();
	});

	it('links a member to the session', () => {
		const db = freshDb();
		const lies = db.insert(members).values({ name: 'Lies' }).returning().get();
		const token = createSession(db, null, null);
		setSessionMember(db, getSession(db, token)!.id, lies.id);
		expect(getSession(db, token)).toMatchObject({ memberId: lies.id, memberName: 'Lies' });
	});

	it('touches at most once a day', () => {
		const db = freshDb();
		const token = createSession(db, null, null);
		const s = getSession(db, token)!;
		expect(touchSession(db, s, new Date(Date.now() + 1000))).toBe(false);
		expect(touchSession(db, s, new Date(Date.now() + 2 * 86_400_000))).toBe(true);
	});

	it('logs out one or all devices', () => {
		const db = freshDb();
		const a = createSession(db, null, null);
		const b = createSession(db, null, null);
		deleteSession(db, getSession(db, a)!.id);
		expect(getSession(db, a)).toBeNull();
		expect(getSession(db, b)).not.toBeNull();
		deleteAllSessions(db);
		expect(getSession(db, b)).toBeNull();
	});

	it('expires sessions unused for a year', () => {
		const db = freshDb();
		const token = createSession(db, null, null);
		pruneSessions(db, new Date(Date.now() + 366 * 86_400_000));
		expect(getSession(db, token)).toBeNull();
	});
});

describe('household PIN setting', () => {
	it('stores and replaces the hash', () => {
		const db = freshDb();
		expect(getPinHash(db)).toBeUndefined();
		setPinHash(db, 'a');
		setPinHash(db, 'b');
		expect(getPinHash(db)).toBe('b');
	});
});

describe('checkSetupCode', () => {
	it('compares case-insensitively and trims', () => {
		expect(checkSetupCode(' ab12cd ', 'AB12CD')).toBe(true);
		expect(checkSetupCode('AB12CE', 'AB12CD')).toBe(false);
		expect(checkSetupCode('AB12', 'AB12CD')).toBe(false);
	});
});

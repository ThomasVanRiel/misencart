import { describe, expect, it } from 'vitest';
import {
	createAdminSession,
	deleteAdminSession,
	getAdminHash,
	isAdminSession,
	pruneAdminSessions,
	setAdminHash
} from './admin';
import { openSystemDb } from './households';

describe('admin', () => {
	it('stores the password hash and keeps sessions apart from families', () => {
		const system = openSystemDb(':memory:');
		expect(getAdminHash(system)).toBeUndefined();
		setAdminHash(system, 'scrypt$hash');
		expect(getAdminHash(system)).toBe('scrypt$hash');

		const token = createAdminSession(system);
		expect(isAdminSession(system, token)).toBe(true);
		expect(isAdminSession(system, token + 'x')).toBe(false);
		expect(isAdminSession(system, undefined)).toBe(false);
		deleteAdminSession(system, token);
		expect(isAdminSession(system, token)).toBe(false);
	});

	it('signs out on a new password and after 30 days unused', () => {
		const system = openSystemDb(':memory:');
		const a = createAdminSession(system);
		setAdminHash(system, 'new');
		expect(isAdminSession(system, a)).toBe(false);
		const b = createAdminSession(system);
		expect(isAdminSession(system, b, new Date(Date.now() + 31 * 86_400_000))).toBe(false);
		const c = createAdminSession(system);
		pruneAdminSessions(system, new Date(Date.now() + 31 * 86_400_000));
		expect(isAdminSession(system, c)).toBe(false);
	});
});

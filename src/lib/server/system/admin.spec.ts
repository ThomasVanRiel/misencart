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

describe('scripts/reset-admin.mjs', () => {
	it('removes the admin password and sessions, not the families', async () => {
		const { mkdtempSync, rmSync } = await import('node:fs');
		const { tmpdir } = await import('node:os');
		const { join } = await import('node:path');
		const { execFileSync } = await import('node:child_process');
		const { createHousehold, listHouseholds, closeAll } = await import('./households');
		const dir = mkdtempSync(join(tmpdir(), 'misencart-reset-'));
		try {
			const system = openSystemDb(join(dir, 'system.db'));
			createHousehold(system, dir, 'Familie Reset');
			setAdminHash(system, 'scrypt$x');
			const token = createAdminSession(system);
			system.$client.close();
			closeAll();

			execFileSync(process.execPath, ['scripts/reset-admin.mjs'], {
				env: { ...process.env, DATA_DIR: dir }
			});

			const after = openSystemDb(join(dir, 'system.db'));
			expect(getAdminHash(after)).toBeUndefined();
			expect(isAdminSession(after, token)).toBe(false);
			expect(listHouseholds(after).map((h) => h.name)).toEqual(['Familie Reset']);
			after.$client.close();
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});

describe('randomFamilyCode', () => {
	it('is long enough and avoids look-alike characters', async () => {
		const { randomFamilyCode } = await import('./households');
		const code = randomFamilyCode();
		expect(code).toMatch(/^[a-km-np-z2-9]{10}$/);
		expect(code).not.toMatch(/[01lIoO]/);
		expect(randomFamilyCode()).not.toBe(code);
	});
});

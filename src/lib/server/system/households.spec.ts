import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dbPathFor, migrateDb, openDb } from '../db/client';
import { items } from '../db/schema';
import {
	adoptLegacyDatabase,
	closeAll,
	createHousehold,
	createInvite,
	findHousehold,
	findHouseholdByName,
	findInvite,
	householdDb,
	openInvites,
	openSystemDb,
	renameHousehold,
	revokeInvite,
	setHouseholdDisabled,
	slugify,
	useInvite,
	HouseholdError
} from './households';

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'misencart-households-'));
});
afterEach(() => {
	closeAll();
	rmSync(dir, { recursive: true, force: true });
});

describe('households', () => {
	it('adopts the old single database as the first, admin family', () => {
		const legacy = openDb(dbPathFor(dir));
		migrateDb(legacy);
		legacy.insert(items).values({ name: 'Oud', normalizedName: 'oud' }).run();
		legacy.$client.close();

		const system = openSystemDb(join(dir, 'system.db'));
		const h = adoptLegacyDatabase(system, dir)!;
		expect(h).toMatchObject({ slug: 'thuis', file: 'misencart.db', isAdmin: true });
		expect(
			householdDb(dir, h)
				.select()
				.from(items)
				.all()
				.some((i) => i.name === 'Oud')
		).toBe(true);
		// only once
		expect(adoptLegacyDatabase(system, dir)).toBeNull();
	});

	it('does nothing on a fresh install', () => {
		const system = openSystemDb(join(dir, 'system.db'));
		expect(adoptLegacyDatabase(system, dir)).toBeNull();
	});

	it('creates families with their own seeded database file', () => {
		const system = openSystemDb(join(dir, 'system.db'));
		const a = createHousehold(system, dir, 'Familie Peeters');
		const b = createHousehold(system, dir, 'familie Janssens', { language: 'nl' });
		expect(a).toMatchObject({ name: 'Familie Peeters', slug: 'familie-peeters', isAdmin: false });
		expect(existsSync(join(dir, a.file))).toBe(true);

		// separate data
		householdDb(dir, a)
			.insert(items)
			.values({ name: 'Alleen A', normalizedName: 'alleen a' })
			.run();
		const inB = householdDb(dir, b).select().from(items).all();
		expect(inB.some((i) => i.name === 'Alleen A')).toBe(false);
		expect(inB.some((i) => i.name === 'Zout')).toBe(true); // seeded staples, in its language
		expect(
			householdDb(dir, a)
				.select()
				.from(items)
				.all()
				.some((i) => i.name === 'Salt')
		).toBe(true);
	});

	it('finds families by name (case and accents ignored), not when disabled', () => {
		const system = openSystemDb(join(dir, 'system.db'));
		const h = createHousehold(system, dir, 'Familie Daëms');
		expect(findHouseholdByName(system, ' familie daems ')?.id).toBe(h.id);
		setHouseholdDisabled(system, h.id, true);
		expect(findHouseholdByName(system, 'Familie Daëms')).toBeUndefined();
		expect(findHousehold(system, h.id)).toBeUndefined();
	});

	it('refuses duplicate names and makes slugs unique', () => {
		const system = openSystemDb(join(dir, 'system.db'));
		createHousehold(system, dir, 'Peeters');
		expect(() => createHousehold(system, dir, 'PEETERS')).toThrow(HouseholdError);
		const other = createHousehold(system, dir, 'Peeters!');
		expect(other.slug).toBe('peeters-2');
		expect(() => renameHousehold(system, other.id, 'peeters')).toThrow(HouseholdError);
		renameHousehold(system, other.id, 'Peeters-Maes');
		expect(findHousehold(system, other.id)?.name).toBe('Peeters-Maes');
		expect(slugify('Ëlla & Co ')).toBe('ella-co');
	});
});

describe('invites', () => {
	it('are one-time, expire, and can be revoked', () => {
		const system = openSystemDb(join(dir, 'system.db'));
		const token = createInvite(system);
		expect(token).toMatch(/^[\w-]{32}$/);
		const invite = findInvite(system, token)!;
		expect(invite).toBeDefined();
		expect(findInvite(system, token + 'x')).toBeUndefined();
		expect(findInvite(system, token, new Date(Date.now() + 15 * 86_400_000))).toBeUndefined();

		const h = createHousehold(system, dir, 'Gasten');
		useInvite(system, invite.id, h.id);
		expect(findInvite(system, token)).toBeUndefined();

		const other = createInvite(system);
		expect(openInvites(system)).toHaveLength(1);
		revokeInvite(system, findInvite(system, other)!.id);
		expect(findInvite(system, other)).toBeUndefined();
	});
});

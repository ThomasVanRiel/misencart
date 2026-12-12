import Database from 'better-sqlite3';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backup, lastBackupAge, prune } from './backup';
import { dbPathFor, migrateDb, openDb } from './client';
import { seed } from './seed';

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'misencart-backup-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('backup', () => {
	it('writes a readable copy of the database', async () => {
		const db = openDb(dbPathFor(dir));
		migrateDb(db);
		seed(db, 'nl');
		const { file } = await backup(db, dir, 14, new Date('2026-11-30T03:00:00Z'));
		expect(file).toMatch(/backups\/misencart-2026-11-30T03-00-00\.db$/);
		const copy = new Database(file, { readonly: true });
		expect(copy.prepare('select count(*) as n from lists').get()).toEqual({ n: 2 });
		copy.close();
		expect(lastBackupAge(dir)).toBeLessThan(60_000);
	});

	it('keeps only the newest backups', () => {
		const b = join(dir, 'backups');
		rmSync(b, { recursive: true, force: true });
		mkdirSync(b);
		writeFileSync(join(b, 'other-2026-11-01T03-00-00.db'), '');
		for (const day of ['01', '02', '03', '04'])
			writeFileSync(join(b, `misencart-2026-11-${day}T03-00-00.db`), '');
		writeFileSync(join(b, 'notes.txt'), '');
		expect(prune(b, 2)).toEqual([
			'misencart-2026-11-02T03-00-00.db',
			'misencart-2026-11-01T03-00-00.db'
		]);
		expect(readdirSync(b).sort()).toEqual([
			'misencart-2026-11-03T03-00-00.db',
			'misencart-2026-11-04T03-00-00.db',
			'notes.txt',
			'other-2026-11-01T03-00-00.db' // other families' backups are kept
		]);
	});

	it('reports no backup yet', () => {
		expect(lastBackupAge(dir)).toBe(Infinity);
		expect(existsSync(join(dir, 'backups'))).toBe(false);
	});
});

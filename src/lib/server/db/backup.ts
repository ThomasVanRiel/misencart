import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { listHouseholds, type SystemDb } from '../system/households';
import type { Household } from '../system/schema';

export const BACKUP_DIR = 'backups';
export const BACKUP_EVERY_MS = 24 * 60 * 60 * 1000;
const NAME = /^([a-z0-9-]+)-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})\.db$/;

/** Anything SQLite-backed that can make an online backup. */
interface Backupable {
	$client: { backup(file: string): Promise<unknown> };
}

/** Consistent copy of the live database (SQLite online backup), then prune old copies. */
export async function backup(
	db: Backupable,
	dataDir: string,
	keep = 14,
	now = new Date(),
	prefix = 'misencart'
): Promise<{ file: string; removed: string[] }> {
	const dir = join(dataDir, BACKUP_DIR);
	mkdirSync(dir, { recursive: true });
	const stamp = now.toISOString().slice(0, 19).replace(/:/g, '-');
	const file = join(dir, `${prefix}-${stamp}.db`);
	await db.$client.backup(file);
	return { file, removed: prune(dir, keep, prefix) };
}

/** Keep the newest `keep` backups with this prefix. */
export function prune(dir: string, keep: number, prefix = 'misencart'): string[] {
	const files = readdirSync(dir)
		.filter((f) => NAME.exec(f)?.[1] === prefix)
		.sort()
		.reverse();
	const removed = files.slice(keep);
	for (const f of removed) unlinkSync(join(dir, f));
	return removed;
}

/** Age of the newest backup in ms (with this prefix), or Infinity. */
export function lastBackupAge(dataDir: string, now = Date.now(), prefix?: string): number {
	try {
		const dir = join(dataDir, BACKUP_DIR);
		const newest = readdirSync(dir)
			.filter((f) => {
				const m = NAME.exec(f);
				return m && (!prefix || m[1] === prefix);
			})
			.map((f) => statSync(join(dir, f)).mtimeMs)
			.sort((a, b) => b - a)[0];
		return newest === undefined ? Infinity : now - newest;
	} catch {
		return Infinity;
	}
}

/** Back up every family (and the system database) daily. */
export function scheduleBackups(
	system: SystemDb,
	dbFor: (h: Household) => Backupable,
	dataDir: string,
	keep: number
): () => void {
	const one = (db: Backupable, prefix: string) => {
		if (lastBackupAge(dataDir, Date.now(), prefix) < BACKUP_EVERY_MS - 60_000) return;
		backup(db, dataDir, keep, new Date(), prefix).then(
			({ file }) => console.log(`[misencart] Backup written: ${file}`),
			(err: unknown) => console.error(`[misencart] Backup of ${prefix} failed:`, err)
		);
	};
	const run = () => {
		one(system, 'system');
		for (const h of listHouseholds(system)) one(dbFor(h), h.slug);
	};
	run();
	const timer = setInterval(run, 60 * 60 * 1000);
	timer.unref();
	return () => clearInterval(timer);
}

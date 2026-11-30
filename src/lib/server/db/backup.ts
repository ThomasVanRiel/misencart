import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { Db } from './client';

export const BACKUP_DIR = 'backups';
export const BACKUP_EVERY_MS = 24 * 60 * 60 * 1000;
const NAME = /^misencart-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})\.db$/;

/** Consistent copy of the live database (SQLite online backup), then prune old copies. */
export async function backup(
	db: Db,
	dataDir: string,
	keep = 14,
	now = new Date()
): Promise<{ file: string; removed: string[] }> {
	const dir = join(dataDir, BACKUP_DIR);
	mkdirSync(dir, { recursive: true });
	const stamp = now.toISOString().slice(0, 19).replace(/:/g, '-');
	const file = join(dir, `misencart-${stamp}.db`);
	await db.$client.backup(file);
	return { file, removed: prune(dir, keep) };
}

/** Keep the newest `keep` backups. */
export function prune(dir: string, keep: number): string[] {
	const files = readdirSync(dir)
		.filter((f) => NAME.test(f))
		.sort()
		.reverse();
	const removed = files.slice(keep);
	for (const f of removed) unlinkSync(join(dir, f));
	return removed;
}

/** Age of the newest backup in ms, or Infinity. */
export function lastBackupAge(dataDir: string, now = Date.now()): number {
	try {
		const dir = join(dataDir, BACKUP_DIR);
		const newest = readdirSync(dir)
			.filter((f) => NAME.test(f))
			.map((f) => statSync(join(dir, f)).mtimeMs)
			.sort((a, b) => b - a)[0];
		return newest === undefined ? Infinity : now - newest;
	} catch {
		return Infinity;
	}
}

/** Back up now if the last one is a day old, then every day. */
export function scheduleBackups(db: Db, dataDir: string, keep: number): () => void {
	const run = () => {
		if (lastBackupAge(dataDir) < BACKUP_EVERY_MS - 60_000) return;
		backup(db, dataDir, keep).then(
			({ file }) => console.log(`[misencart] Backup written: ${file}`),
			(err: unknown) => console.error('[misencart] Backup failed:', err)
		);
	};
	run();
	const timer = setInterval(run, 60 * 60 * 1000);
	timer.unref();
	return () => clearInterval(timer);
}

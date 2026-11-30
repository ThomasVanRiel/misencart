// Manual backup of every family (and the system database), runnable inside the container:
//   docker compose exec misencart node scripts/backup.mjs
// The server also backs up daily by itself (see src/lib/server/db/backup.ts).
import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const dataDir = process.env.DATA_DIR || './data';
const dir = join(dataDir, 'backups');
mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');

/**
 * @param {string} file database file relative to DATA_DIR
 * @param {string} prefix backup file name prefix
 */
async function backup(file, prefix) {
	const db = new Database(join(dataDir, file), { readonly: true });
	const target = join(dir, `${prefix}-${stamp}.db`);
	await db.backup(target);
	db.close();
	console.log(`Backup written: ${target}`);
}

const systemFile = join(dataDir, 'system.db');
if (existsSync(systemFile)) {
	const system = new Database(systemFile, { readonly: true });
	const families = /** @type {{ slug: string, file: string }[]} */ (
		system.prepare('select slug, file from households').all()
	);
	system.close();
	await backup('system.db', 'system');
	for (const f of families) await backup(f.file, f.slug);
} else if (existsSync(join(dataDir, 'misencart.db'))) {
	await backup('misencart.db', 'misencart');
}

// Manual backup, runnable inside the container (plain JS, no dev tools):
//   docker compose exec misencart node scripts/backup.mjs
// The server also backs up daily by itself (see src/lib/server/db/backup.ts).
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const dataDir = process.env.DATA_DIR || './data';
const dir = join(dataDir, 'backups');
mkdirSync(dir, { recursive: true });
const file = join(dir, `misencart-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.db`);
const db = new Database(join(dataDir, 'misencart.db'), { readonly: true });
await db.backup(file);
db.close();
console.log(`Backup written: ${file}`);

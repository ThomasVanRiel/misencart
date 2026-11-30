// Forgot the admin password? Remove it (and sign out /admin everywhere):
//   docker compose exec misencart node scripts/reset-admin.mjs
//   docker compose restart misencart
//   docker compose logs misencart | grep "admin password"   → new setup code, then open /admin
// Families and their data are not touched.
import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const file = join(process.env.DATA_DIR || './data', 'system.db');
if (!existsSync(file)) {
	console.error(`No ${file}: nothing to reset.`);
	process.exit(1);
}
const db = new Database(file);
db.prepare("delete from system_settings where key = 'admin_password_hash'").run();
db.prepare('delete from admin_sessions').run();
db.close();
console.log('Admin password removed. Restart the app to get a new setup code, then open /admin.');

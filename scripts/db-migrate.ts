// Apply pending migrations to the system database and every family's database.
// The server does the same on start; this is for manual use.
import { join } from 'node:path';
import {
	adoptLegacyDatabase,
	householdDb,
	listHouseholds,
	openSystemDb,
	SYSTEM_DB
} from '../src/lib/server/system/households';

const dataDir = process.env.DATA_DIR || './data';
const system = openSystemDb(join(dataDir, SYSTEM_DB));
adoptLegacyDatabase(system, dataDir);
for (const h of listHouseholds(system)) {
	householdDb(dataDir, h);
	console.log(`Migrated ${h.name} (${h.file})`);
}

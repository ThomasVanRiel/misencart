// Rebuild derived data from the event log, for every family.
import { join } from 'node:path';
import { recompute } from '../src/lib/server/learning/recompute';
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
	console.log(`${h.name}:`, recompute(householdDb(dataDir, h)));
}

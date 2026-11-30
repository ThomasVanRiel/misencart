// Rebuild derived data from the event log in $DATA_DIR/misencart.db.
import { dbPathFor, migrateDb, openDb } from '../src/lib/server/db/client';
import { recompute } from '../src/lib/server/learning/recompute';

const db = openDb(dbPathFor(process.env.DATA_DIR || './data'));
migrateDb(db);
console.log('Recomputed:', recompute(db));

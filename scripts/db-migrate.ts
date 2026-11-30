// Apply pending migrations and seed data to $DATA_DIR/misencart.db.
// The server does the same on start; this is for manual use.
import { dbPathFor, migrateDb, openDb } from '../src/lib/server/db/client';
import { seed } from '../src/lib/server/db/seed';

const file = dbPathFor(process.env.DATA_DIR || './data');
const db = openDb(file);
migrateDb(db);
const result = seed(db);
console.log(`Migrated ${file}; seed added ${result.listsAdded} lists, ${result.itemsAdded} items.`);

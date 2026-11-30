/** Route glue: keep a family's linked recipes in step with what their authors share. */
import { getSystem } from '../db/index';
import type { Db } from '../db/client';
import { publish } from '../bus';
import { syncLinked } from './public';

const SYNC_EVERY_MS = 15_000;
const lastSync = new Map<number, number>();

/** Cheap (one system query), throttled per family; never breaks a page load. */
export function syncFamily(householdId: number, db: Db, force = false): void {
	const now = Date.now();
	if (!force && now - (lastSync.get(householdId) ?? 0) < SYNC_EVERY_MS) return;
	lastSync.set(householdId, now);
	try {
		if (syncLinked(getSystem(), db, householdId)) publish(householdId, { scope: 'list' });
	} catch (e) {
		console.error('[misencart] syncing shared recipes failed', e);
	}
}

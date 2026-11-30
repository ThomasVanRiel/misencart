/**
 * IndexedDB copy of the mutation queue, so changes made without signal survive a reload or a
 * closed tab. Replays are safe: every mutation is idempotent on its id. Best effort: when
 * IndexedDB is unavailable (private mode), the queue just lives in memory.
 */
import type { Mutation } from '#lib/mutations.ts';

const DB_NAME = 'misencart';
const STORE = 'outbox';

let dbPromise: Promise<IDBDatabase | null> | undefined;

function db(): Promise<IDBDatabase | null> {
	dbPromise ??= new Promise((resolve) => {
		if (typeof indexedDB === 'undefined') return resolve(null);
		try {
			const req = indexedDB.open(DB_NAME, 1);
			req.onupgradeneeded = () => {
				// autoIncrement keys keep insertion order for replay
				req.result.createObjectStore(STORE, { autoIncrement: true }).createIndex('id', 'id', {
					unique: true
				});
			};
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => resolve(null);
			req.onblocked = () => resolve(null);
		} catch {
			resolve(null);
		}
	});
	return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void) {
	return db().then(
		(d) =>
			new Promise<T | undefined>((resolve) => {
				if (!d) return resolve(undefined);
				try {
					const t = d.transaction(STORE, mode);
					const req = run(t.objectStore(STORE));
					t.oncomplete = () => resolve(req ? req.result : undefined);
					t.onerror = () => resolve(undefined);
					t.onabort = () => resolve(undefined);
				} catch {
					resolve(undefined);
				}
			})
	);
}

export function saveMutations(mutations: Mutation[]): Promise<unknown> {
	return tx('readwrite', (store) => {
		for (const m of mutations) store.put(m);
	});
}

export function removeMutations(ids: string[]): Promise<unknown> {
	return tx('readwrite', (store) => {
		const index = store.index('id');
		for (const id of ids) {
			const req = index.getKey(id);
			req.onsuccess = () => {
				if (req.result !== undefined) store.delete(req.result);
			};
		}
	});
}

export async function loadMutations(): Promise<Mutation[]> {
	return ((await tx('readonly', (store) => store.getAll())) as Mutation[] | undefined) ?? [];
}

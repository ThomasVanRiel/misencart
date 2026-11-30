/**
 * IndexedDB copy of the mutation queue, so changes made without signal survive a reload or a
 * closed tab. Replays are safe: every mutation is idempotent on its id. Best effort: when
 * IndexedDB is unavailable (private mode), the queue just lives in memory.
 */
import type { Mutation } from '#lib/mutations.ts';

const DB_NAME = 'misencart';
const STORE = 'outbox';
const VERSION = 2;

/** Stored per mutation, tagged with the family it belongs to. */
interface Record_ {
	id: string;
	household: number;
	mutation: Mutation;
}

let dbPromise: Promise<IDBDatabase | null> | undefined;

function db(): Promise<IDBDatabase | null> {
	dbPromise ??= new Promise((resolve) => {
		if (typeof indexedDB === 'undefined') return resolve(null);
		try {
			const req = indexedDB.open(DB_NAME, VERSION);
			req.onupgradeneeded = () => {
				// v1 stored bare mutations without a family: start over (nothing of value is lost
				// once the page has been online; pending v1 items predate multi-family hosting)
				if (req.result.objectStoreNames.contains(STORE)) req.result.deleteObjectStore(STORE);
				// autoIncrement keys keep insertion order for replay
				const store = req.result.createObjectStore(STORE, { autoIncrement: true });
				store.createIndex('id', 'id', { unique: true });
				store.createIndex('household', 'household');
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

export function saveMutations(household: number, mutations: Mutation[]): Promise<unknown> {
	return tx('readwrite', (store) => {
		for (const mutation of mutations)
			store.put({ id: mutation.id, household, mutation } satisfies Record_);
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

/** This family's queued mutations, oldest first. */
export async function loadMutations(household: number): Promise<Mutation[]> {
	const rows =
		((await tx('readonly', (store) => store.index('household').getAll(household))) as
			Record_[] | undefined) ?? [];
	return rows.map((r) => r.mutation);
}

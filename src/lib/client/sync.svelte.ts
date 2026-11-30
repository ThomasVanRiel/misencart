/**
 * Client mutation queue: optimistic, ordered, retried until the server answers.
 * M3 persists this queue in IndexedDB so shop mode survives reloads without signal.
 */
import { loadMutations, removeMutations, saveMutations } from './outbox';
import { refreshList } from './refresh';
import {
	MAX_BATCH,
	type BatchItemResult,
	type BatchResponse,
	type Mutation
} from '#lib/mutations.ts';

interface Pending {
	mutation: Mutation;
	/** server version after it was applied; set once confirmed */
	appliedAt?: number;
}

const MIN_DELAY = 1_000;
const MAX_DELAY = 30_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class SyncQueue {
	items = $state<Pending[]>([]);
	/** false after a failed request, until one succeeds */
	online = $state(true);

	#waiters = new Map<string, (r: BatchItemResult) => void>();
	/** results by mutation id, so later actions can wait for an earlier one (bounded) */
	#results = new Map<string, Promise<BatchItemResult>>();
	#running = false;
	#delay = MIN_DELAY;
	#wake: (() => void) | undefined;

	/** Mutations the given server view does not include yet. */
	pendingFor(version: number): Mutation[] {
		return this.items
			.filter((p) => p.appliedAt === undefined || p.appliedAt > version)
			.map((p) => p.mutation);
	}

	send(...mutations: Mutation[]): Promise<BatchItemResult[]> {
		const done = Promise.all(
			mutations.map((m) => {
				const result = new Promise<BatchItemResult>((res) => this.#waiters.set(m.id, res));
				this.#results.set(m.id, result);
				if (this.#results.size > 500) {
					this.#results.delete(this.#results.keys().next().value!);
				}
				return result;
			})
		);
		this.items.push(...mutations.map((mutation) => ({ mutation })));
		void saveMutations(this.#household, mutations);
		void this.#flush();
		return done;
	}

	#household = 0;

	/** The signed-in family: queued mutations are stored and replayed per family. */
	setHousehold(id: number) {
		this.#household = id;
	}

	/** Replay this family's mutations saved by an earlier page load that never reached the server. */
	async restore() {
		const saved = await loadMutations(this.#household);
		const known = new Set(this.items.map((p) => p.mutation.id));
		const missing = saved.filter((m) => !known.has(m.id));
		if (!missing.length) return;
		this.items.unshift(...missing.map((mutation) => ({ mutation })));
		void this.#flush();
	}

	/** The server's answer to an earlier mutation, if it was sent from this page. */
	resultOf(id: string): Promise<BatchItemResult> | undefined {
		return this.#results.get(id);
	}

	/** Retry now (e.g. when the browser comes back online). */
	retry() {
		this.#delay = MIN_DELAY;
		this.#wake?.();
	}

	async #flush() {
		if (this.#running) return;
		this.#running = true;
		try {
			for (;;) {
				const batch = this.items.filter((p) => p.appliedAt === undefined).slice(0, MAX_BATCH);
				if (batch.length === 0) break;
				const mutations = batch.map((p) => $state.snapshot<Mutation>(p.mutation));

				let response: BatchResponse;
				try {
					const res = await fetch('/api/mutations', {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ mutations })
					});
					if (res.status === 401) {
						// Session gone (logged out elsewhere, or PIN changed): sign in again.
						window.location.href = '/login';
						return;
					}
					if (res.status >= 500 || res.status === 0) throw new Error(`server ${res.status}`);
					if (!res.ok) {
						// The batch itself was rejected: don't retry it forever.
						this.#settle(
							mutations,
							mutations.map(() => ({ ok: false, status: res.status, error: 'rejected' })),
							undefined
						);
						continue;
					}
					response = (await res.json()) as BatchResponse;
				} catch {
					this.online = false;
					await new Promise<void>((resolve) => {
						this.#wake = resolve;
						void sleep(this.#delay).then(() => resolve());
					});
					this.#delay = Math.min(this.#delay * 2, MAX_DELAY);
					continue;
				}

				this.online = true;
				this.#delay = MIN_DELAY;
				this.#settle(mutations, response.results, response.version);
				await refreshList();
				this.#cleanup();
			}
		} finally {
			this.#running = false;
		}
	}

	#settle(mutations: Mutation[], results: BatchItemResult[], version: number | undefined) {
		void removeMutations(mutations.map((m) => m.id));
		mutations.forEach((m, i) => {
			const item = this.items.find((p) => p.mutation.id === m.id);
			const result = results[i];
			if (item) {
				// Failed mutations are dropped from the overlay right away.
				if (result.ok && version !== undefined) item.appliedAt = version;
				else this.items.splice(this.items.indexOf(item), 1);
			}
			this.#waiters.get(m.id)?.(result);
			this.#waiters.delete(m.id);
		});
	}

	#cleanup() {
		// Confirmed mutations can go once the refreshed view includes them.
		// Only write when something changes: this runs from an effect.
		const keep = this.items.filter((p) => p.appliedAt === undefined || p.appliedAt > this.#seen);
		if (keep.length !== this.items.length) this.items = keep;
	}

	#seen = 0;
	/** Called by the layout with each server view version. */
	observe(version: number) {
		this.#seen = Math.max(this.#seen, version);
		this.#cleanup();
	}
}

export const sync = new SyncQueue();

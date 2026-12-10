/**
 * The mutations a paired watch may send (docs/WATCH.md): shop mode and nothing else. Same
 * validation and idempotency as POST /api/mutations.
 */
import { MAX_BATCH, parseMutation, type Mutation } from '../../mutations';

export const WATCH_MUTATIONS = ['tick', 'untick', 'not_bought', 'start_trip', 'end_trip'] as const;
export type WatchMutation = Extract<Mutation, { type: (typeof WATCH_MUTATIONS)[number] }>;

const allowed: readonly string[] = WATCH_MUTATIONS;

/** A batch from a watch: the typed mutations, or an error message per item. */
export function parseWatchBatch(body: unknown): (WatchMutation | string)[] | null {
	const raw = (body as { mutations?: unknown } | null)?.mutations;
	if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_BATCH) return null;
	return raw.map((item) => {
		const m = parseMutation(item);
		if (typeof m === 'string') return m;
		return allowed.includes(m.type) ? (m as WatchMutation) : `not allowed from a watch: ${m.type}`;
	});
}

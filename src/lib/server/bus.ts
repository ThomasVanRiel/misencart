/** In-process change notifications per family, fanned out to that family's SSE clients. */
export type ChangeMessage = { scope: 'list' };

type Listener = (message: ChangeMessage) => void;
const listeners = new Map<number, Set<Listener>>();

export function subscribe(householdId: number, listener: Listener): () => void {
	const set = listeners.get(householdId) ?? new Set<Listener>();
	set.add(listener);
	listeners.set(householdId, set);
	return () => {
		set.delete(listener);
		if (!set.size) listeners.delete(householdId);
	};
}

export function publish(householdId: number, message: ChangeMessage): void {
	for (const listener of listeners.get(householdId) ?? []) {
		try {
			listener(message);
		} catch {
			// a broken connection must not affect others
		}
	}
}

export function listenerCount(householdId?: number): number {
	if (householdId !== undefined) return listeners.get(householdId)?.size ?? 0;
	return [...listeners.values()].reduce((n, s) => n + s.size, 0);
}

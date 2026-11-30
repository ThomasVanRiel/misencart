/** In-process change notifications, fanned out to SSE clients. */
export type ChangeMessage = { scope: 'list' };

type Listener = (message: ChangeMessage) => void;
const listeners = new Set<Listener>();

export function subscribe(listener: Listener): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function publish(message: ChangeMessage): void {
	for (const listener of listeners) {
		try {
			listener(message);
		} catch {
			// a broken connection must not affect others
		}
	}
}

export function listenerCount(): number {
	return listeners.size;
}

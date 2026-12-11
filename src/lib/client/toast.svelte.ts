/**
 * One toast at a time, e.g. "Tomaten toegevoegd · Ongedaan maken".
 *
 * Undo toasts stack up while they keep coming: after undoing the newest, the one before it
 * shows again, so several quick removals can be undone one by one. The history goes when the
 * toast times out or any other toast replaces it.
 */
export interface ToastAction {
	label: string;
	run: () => void;
	/** reverses what the toast reports: kept in the undo history */
	undo?: boolean;
}

interface Toast {
	id: number;
	message: string;
	action?: ToastAction;
}

const DURATION_MS = 5_000;
export const MAX_UNDO = 10;

class Toasts {
	current = $state<Toast | null>(null);
	#history: Toast[] = [];
	#timer: ReturnType<typeof setTimeout> | undefined;
	#id = 0;

	show(message: string, action?: ToastAction) {
		const toast = { id: ++this.#id, message, action };
		if (action?.undo) this.#history = [...this.#history, toast].slice(-MAX_UNDO);
		else this.#history = [];
		this.#display(toast);
	}

	/** Run the shown toast's action; the undo toast before it comes back, if any. */
	act() {
		const toast = this.current;
		if (!toast?.action) return;
		this.#history = this.#history.filter((h) => h.id !== toast.id);
		toast.action.run();
		const previous = this.#history.at(-1);
		if (previous) this.#display(previous);
		else this.dismiss();
	}

	dismiss() {
		clearTimeout(this.#timer);
		this.#history = [];
		this.current = null;
	}

	#display(toast: Toast) {
		clearTimeout(this.#timer);
		this.current = toast;
		this.#timer = setTimeout(() => {
			if (this.current?.id === toast.id) this.dismiss();
		}, DURATION_MS);
	}
}

export const toasts = new Toasts();

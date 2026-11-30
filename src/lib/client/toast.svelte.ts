/** One toast at a time, e.g. "Tomaten toegevoegd · Ongedaan maken". */
export interface ToastAction {
	label: string;
	run: () => void;
}

const DURATION_MS = 5_000;

class Toasts {
	current = $state<{ id: number; message: string; action?: ToastAction } | null>(null);
	#timer: ReturnType<typeof setTimeout> | undefined;
	#id = 0;

	show(message: string, action?: ToastAction) {
		clearTimeout(this.#timer);
		const id = ++this.#id;
		this.current = { id, message, action };
		this.#timer = setTimeout(() => {
			if (this.current?.id === id) this.current = null;
		}, DURATION_MS);
	}

	dismiss() {
		clearTimeout(this.#timer);
		this.current = null;
	}
}

export const toasts = new Toasts();

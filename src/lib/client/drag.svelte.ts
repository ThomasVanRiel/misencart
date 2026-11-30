/**
 * Drag from the library (large screen) onto a day of the week or onto the list.
 * Native drag and drop, so it's mouse-first; every drag has a button alternative.
 */
export type Dragged = { kind: 'recipe' | 'item'; id: number; name: string };
export type DropTarget = { day: string } | 'list';

class LibraryDrag {
	/** what's being dragged, null when nothing is */
	item = $state<Dragged | null>(null);
	/** where it would land */
	over = $state<DropTarget | null>(null);

	start(event: DragEvent, item: Dragged) {
		this.item = item;
		event.dataTransfer?.setData('text/plain', item.name);
		if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
	}

	end() {
		this.item = null;
		this.over = null;
	}

	/** Allow a drop here if the dragged thing fits; call from dragover. */
	accept(event: DragEvent, target: DropTarget, fits: (item: Dragged) => boolean): boolean {
		if (!this.item || !fits(this.item)) return false;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
		this.over = target;
		return true;
	}

	isOver(target: DropTarget): boolean {
		if (!this.item || !this.over) return false;
		if (target === 'list' || this.over === 'list') return target === this.over;
		return target.day === this.over.day;
	}

	/** The dragged item, once, on drop. */
	take(event: DragEvent): Dragged | null {
		event.preventDefault();
		const item = this.item;
		this.end();
		return item;
	}
}

export const libraryDrag = new LibraryDrag();

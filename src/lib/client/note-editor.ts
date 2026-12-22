/**
 * The family note's editor is one contenteditable box whose lines are rebuilt, styled, as they
 * are typed (`#lib/markdown.ts`). These helpers turn the box into text and back and keep the
 * cursor where it was, counted in characters of the text.
 */

import { noteLines, styleLine } from '../markdown.ts';

/** One element per line: `div.line`, its segments as spans. Built from text, never HTML. */
export function renderNote(root: HTMLElement, text: string) {
	if (!text) return root.replaceChildren();
	root.replaceChildren(
		...noteLines(text).map((line) => {
			const styled = styleLine(line);
			const div = document.createElement('div');
			div.className = `line ${styled.kind}`;
			if (styled.depth) div.dataset.depth = String(styled.depth);
			if (styled.done !== null) div.dataset.done = String(styled.done);
			for (const seg of styled.segments) {
				const span = document.createElement('span');
				span.textContent = seg.text;
				if (seg.styles.length) span.className = seg.styles.join(' ');
				if (seg.href) span.dataset.href = seg.href;
				div.append(span);
			}
			// an empty line still needs height and a place for the cursor
			if (!line) div.append(document.createElement('br'));
			return div;
		})
	);
}

/**
 * The text in the box: a line per `div`. What the browser typed outside of them (into an empty
 * box) counts as a line of its own; a `br` is no text.
 */
export function readNote(root: Node): string {
	const lines: string[] = [];
	let loose: string | null = null;
	for (const node of root.childNodes) {
		if (node.nodeName === 'DIV') {
			if (loose !== null) lines.push(loose);
			loose = null;
			lines.push(node.textContent ?? '');
		} else if (node.nodeName !== 'BR') loose = (loose ?? '') + (node.textContent ?? '');
	}
	if (loose !== null) lines.push(loose);
	return lines.join('\n');
}

/** Where a point in the box is, in characters of `readNote`. */
function offsetOf(root: HTMLElement, node: Node, offset: number): number {
	const range = document.createRange();
	range.setStart(root, 0);
	range.setEnd(node, offset);
	const before = readNote(range.cloneContents());
	// a point between two lines (in the box itself) is the start of the next one
	return node === root && offset > 0 && offset < root.childNodes.length
		? before.length + 1
		: before.length;
}

/** The selection in the box as character offsets, or null when it is elsewhere. */
export function getSelectionOffsets(root: HTMLElement): { start: number; end: number } | null {
	const sel = root.ownerDocument.getSelection();
	if (!sel || !sel.rangeCount) return null;
	const range = sel.getRangeAt(0);
	if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
	const start = offsetOf(root, range.startContainer, range.startOffset);
	const end = range.collapsed ? start : offsetOf(root, range.endContainer, range.endOffset);
	return { start, end };
}

/** The point at a character offset of the text, in the box as `renderNote` built it. */
function pointAt(root: HTMLElement, offset: number): [Node, number] {
	let left = offset;
	for (const line of root.children) {
		const length = line.textContent?.length ?? 0;
		if (left <= length) {
			const walker = root.ownerDocument.createTreeWalker(line, NodeFilter.SHOW_TEXT);
			for (let text = walker.nextNode(); text; text = walker.nextNode()) {
				const n = (text as Text).length;
				if (left <= n) return [text, left];
				left -= n;
			}
			return [line, 0];
		}
		left -= length + 1;
	}
	return [root, root.childNodes.length];
}

export function setSelectionOffsets(root: HTMLElement, start: number, end = start) {
	const sel = root.ownerDocument.getSelection();
	if (!sel) return;
	const range = root.ownerDocument.createRange();
	range.setStart(...pointAt(root, start));
	range.setEnd(...pointAt(root, end));
	sel.removeAllRanges();
	sel.addRange(range);
}

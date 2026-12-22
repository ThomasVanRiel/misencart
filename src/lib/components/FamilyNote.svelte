<!--
	The family's free note on the week menu: one box that shows and edits at once. Lines are
	styled as they are typed (bold, headings, lists, to-dos, links; the marks stay, faint), a to-do
	ticks with a tap, a link opens with a tap while the box isn't being typed in. Saved by itself
	after a pause and when leaving the box.
-->
<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { Bold, Heading, Italic, List, ListTodo } from '@lucide/svelte';
	import {
		getSelectionOffsets,
		readNote,
		renderNote,
		setSelectionOffsets
	} from '#lib/client/note-editor.ts';
	import { relativeTime } from '#lib/format.ts';
	import { t } from '#lib/i18n/index.ts';
	import { newLine, prefixLines, toggleTask, wrapSelection } from '#lib/markdown.ts';
	import { MAX_FAMILY_NOTE_LENGTH } from '#lib/mutations.ts';
	import type { WeekView } from '#lib/types.ts';

	interface Props {
		note: WeekView['familyNote'];
		/** null clears the note */
		onsave: (text: string | null) => void;
	}

	let { note, onsave }: Props = $props();

	const SAVE_AFTER_MS = 1500;

	let box: HTMLDivElement | undefined = $state();
	let wrap: HTMLDivElement | undefined = $state();
	let focused = $state(false);
	let text = '';
	let saved = '';
	let selection = { start: 0, end: 0 };
	let composing = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	// a change from another phone shows unless this one is typing (it would wipe the typing)
	$effect(() => {
		const incoming = note?.text ?? '';
		if (!box || untrack(() => focused)) return;
		text = saved = incoming;
		renderNote(box, text);
	});

	function save() {
		clearTimeout(timer);
		if (text === saved) return;
		saved = text;
		onsave(text.trim() ? text : null);
	}
	onDestroy(save);

	function show(next: string, start: number, end = start) {
		text = next;
		renderNote(box!, text);
		if (focused) setSelectionOffsets(box!, start, end);
		selection = { start, end };
		clearTimeout(timer);
		timer = setTimeout(save, SAVE_AFTER_MS);
	}

	function oninput() {
		if (composing || !box) return;
		const next = readNote(box);
		const at = getSelectionOffsets(box) ?? { start: next.length, end: next.length };
		// too long: the last change doesn't take
		if (next.length > MAX_FAMILY_NOTE_LENGTH) return show(text, selection.start, selection.end);
		show(next, at.start, at.end);
	}

	function onbeforeinput(event: InputEvent) {
		if (event.inputType !== 'insertParagraph' && event.inputType !== 'insertLineBreak') return;
		event.preventDefault();
		const at = getSelectionOffsets(box!) ?? selection;
		const next = newLine(readNote(box!), at.start, at.end);
		if (next.text.length <= MAX_FAMILY_NOTE_LENGTH) show(next.text, next.at);
	}

	/** a tap on a to-do ticks it; on a link, opens it (while typing, it places the cursor) */
	function onpointerdown(event: PointerEvent) {
		const target = event.target as Element;
		const task = target.closest('.task');
		if (task && box) {
			event.preventDefault();
			const line = [...box.children].indexOf(task.closest('.line')!);
			show(toggleTask(text, line), selection.start, selection.end);
			save();
			return;
		}
		const link = target.closest<HTMLElement>('[data-href]');
		if (link && !focused) {
			event.preventDefault();
			window.open(link.dataset.href, '_blank', 'noopener,noreferrer');
		}
	}

	function onselectionchange() {
		if (focused && box) selection = getSelectionOffsets(box) ?? selection;
	}

	function format(
		change: (text: string, start: number, end: number) => typeof selection & { text: string }
	) {
		const next = change(text, selection.start, selection.end);
		if (next.text.length > MAX_FAMILY_NOTE_LENGTH) return;
		box?.focus();
		show(next.text, next.start, next.end);
	}

	const tools = [
		{ label: () => t.week.familyNote.bold, icon: Bold, run: wrapWith('**') },
		{ label: () => t.week.familyNote.italic, icon: Italic, run: wrapWith('*') },
		{ label: () => t.week.familyNote.heading, icon: Heading, run: prefixWith('# ') },
		{ label: () => t.week.familyNote.list, icon: List, run: prefixWith('- ') },
		{ label: () => t.week.familyNote.todo, icon: ListTodo, run: prefixWith('- [ ] ') }
	];
	function wrapWith(marks: string) {
		return () => format((text, start, end) => wrapSelection(text, start, end, marks));
	}
	function prefixWith(prefix: string) {
		return () => format((text, start, end) => prefixLines(text, start, end, prefix));
	}
</script>

<svelte:document {onselectionchange} />

<div
	class="family-note"
	bind:this={wrap}
	onfocusin={() => (focused = true)}
	onfocusout={(event) => {
		// the toolbar is part of the box
		if (wrap?.contains(event.relatedTarget as Node | null)) return;
		focused = false;
		save();
	}}
>
	<div
		bind:this={box}
		class="box"
		class:focused
		contenteditable="plaintext-only"
		role="textbox"
		tabindex="0"
		aria-multiline="true"
		aria-label={t.week.familyNote.label}
		data-placeholder={t.week.familyNote.placeholder}
		spellcheck="true"
		{oninput}
		{onbeforeinput}
		{onpointerdown}
		oncompositionstart={() => (composing = true)}
		oncompositionend={() => {
			composing = false;
			oninput();
		}}
	></div>
	{#if focused}
		<div class="tools" role="toolbar" aria-label={t.week.familyNote.toolbar}>
			{#each tools as tool (tool.icon)}
				<button
					type="button"
					aria-label={tool.label()}
					title={tool.label()}
					onpointerdown={(e) => e.preventDefault()}
					onclick={tool.run}
				>
					<tool.icon size={18} aria-hidden="true" />
				</button>
			{/each}
		</div>
	{:else if note}
		<small>{t.week.familyNote.by(note.by, relativeTime(note.at))}</small>
	{/if}
</div>

<style>
	.family-note {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.box {
		min-height: 88px;
		padding: 12px 14px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 15px;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		outline: 0;
		cursor: text;
	}

	.box.focused {
		border-color: var(--c-primary);
		box-shadow: 0 0 0 1px var(--c-primary);
	}

	.box:empty::before {
		content: attr(data-placeholder);
		color: var(--c-muted);
		pointer-events: none;
	}

	.box :global(.line.h) {
		font-family: var(--font-display, inherit);
		font-size: 18px;
		font-weight: 700;
		line-height: 1.4;
	}

	.box :global(.line.h:not(:first-child)) {
		margin-top: 6px;
	}

	.box :global(.line.hr) {
		color: var(--c-border-strong);
	}

	.box :global(.b) {
		font-weight: 700;
	}

	.box :global(.i) {
		font-style: italic;
	}

	.box :global(.s) {
		text-decoration: line-through;
	}

	.box :global(.line[data-done='true']) {
		color: var(--c-muted);
	}

	.box :global(.mark) {
		color: var(--c-muted);
		opacity: 0.55;
		font-weight: 400;
		font-style: normal;
		text-decoration: none;
	}

	.box :global(.bullet) {
		color: var(--c-primary-dark);
		font-weight: 700;
	}

	/* "[ ]" draws as a box to tick; the brackets stay in the text, unseen */
	.box :global(.task) {
		position: relative;
		display: inline-block;
		min-width: 24px;
		color: transparent;
		cursor: pointer;
		text-decoration: none;
	}

	.box :global(.task::before) {
		content: '';
		position: absolute;
		left: 0;
		top: 50%;
		width: 16px;
		height: 16px;
		translate: 0 -50%;
		border: 1.5px solid var(--c-primary);
		border-radius: 4px;
		background: var(--c-surface);
	}

	.box :global(.line[data-done='true'] .task::before) {
		background: var(--c-primary-fill);
		border-color: var(--c-primary-fill);
	}

	.box :global(.line[data-done='true'] .task::after) {
		content: '';
		position: absolute;
		left: 5.5px;
		top: 50%;
		width: 4px;
		height: 8px;
		translate: 0 -65%;
		rotate: 45deg;
		border: solid var(--c-on-fill);
		border-width: 0 2px 2px 0;
	}

	.box :global(.link) {
		color: var(--c-primary-dark);
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.box:not(.focused) :global(.link) {
		cursor: pointer;
	}

	.tools {
		display: flex;
		gap: 4px;
	}

	.tools button {
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
		border: 1px solid var(--c-border);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		cursor: pointer;
	}

	small {
		align-self: flex-end;
		font-size: 12px;
		color: var(--c-muted);
	}
</style>

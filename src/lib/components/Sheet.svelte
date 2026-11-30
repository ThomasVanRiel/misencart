<!--
	Bottom sheet on top of a native modal <dialog> (focus trap, Escape, inert background).
	The caller owns `open`; Escape, a tap on the scrim, and the parent's close buttons call `onclose`.
	Pair with shallow routing (pushState) so the back gesture closes the top sheet first.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		onclose: () => void;
		/** id of the element that names the sheet (usually its h1) */
		labelledby: string;
		/** full: nearly full height (add sheet); compact: fits its content */
		size?: 'full' | 'compact';
		children: Snippet;
	}

	let { open, onclose, labelledby, size = 'full', children }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	function oncancel(event: Event) {
		// Escape: let the owner close (keeps history in sync) instead of the browser.
		event.preventDefault();
		onclose();
	}

	function onclick(event: MouseEvent) {
		// The sheet body covers the dialog box, so a click on the dialog itself is the scrim.
		if (event.target === dialog) onclose();
	}
</script>

<dialog
	bind:this={dialog}
	class:compact={size === 'compact'}
	aria-labelledby={labelledby}
	{oncancel}
	{onclick}
>
	<div class="body">
		<div class="handle" aria-hidden="true"></div>
		{@render children()}
	</div>
</dialog>

<style>
	dialog {
		position: fixed;
		inset: auto 0 0 0;
		width: 100%;
		max-width: 560px;
		height: calc(100dvh - 40px);
		max-height: none;
		margin: 0 auto;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
		background: var(--c-ground);
		color: var(--c-ink);
	}

	dialog.compact {
		height: auto;
		max-height: calc(100dvh - 40px);
	}

	dialog[open] {
		animation: slide-up 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}

	dialog::backdrop {
		background: var(--c-scrim);
	}

	.body {
		display: flex;
		flex-direction: column;
		height: 100%;
		max-height: calc(100dvh - 40px);
		overflow-y: auto;
		padding-bottom: var(--safe-bottom);
	}

	.handle {
		flex: none;
		align-self: center;
		width: 40px;
		height: 5px;
		margin-top: 8px;
		border-radius: 3px;
		background: var(--c-handle);
	}

	@keyframes slide-up {
		from {
			transform: translateY(100%);
		}
	}
</style>

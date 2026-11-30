<!--
	Large-screen side panel on a native modal <dialog>, docked to the right (check screen).
	Same contract as Sheet: the caller owns `open`; Escape and a click beside it call `onclose`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		onclose: () => void;
		/** id of the element that names the panel (usually its h1) */
		labelledby: string;
		children: Snippet;
	}

	let { open, onclose, labelledby, children }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	function oncancel(event: Event) {
		event.preventDefault();
		onclose();
	}

	function onclick(event: MouseEvent) {
		if (event.target === dialog) onclose();
	}
</script>

<dialog bind:this={dialog} aria-labelledby={labelledby} {oncancel} {onclick}>
	<div class="body">
		{@render children()}
	</div>
</dialog>

<style>
	dialog {
		position: fixed;
		inset: 0 0 0 auto;
		width: min(520px, 100%);
		height: 100dvh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		border-left: 1px solid var(--c-border);
		background: var(--c-ground);
		color: var(--c-ink);
		box-shadow: -12px 0 40px rgb(0 0 0 / 0.12);
	}

	dialog[open] {
		animation: slide-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}

	dialog::backdrop {
		background: rgb(27 31 29 / 0.32);
	}

	.body {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-height: 100%;
		padding: 20px 24px 0;
	}

	@media (prefers-reduced-motion: reduce) {
		dialog[open] {
			animation: none;
		}
	}

	@keyframes slide-in {
		from {
			transform: translateX(100%);
		}
	}
</style>

<!-- Snel toevoegen. M0: the shell only; search, parsing and results land in M1. -->
<script lang="ts">
	import { nl } from '#lib/i18n/nl.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		onclose: () => void;
	}

	let { open, onclose }: Props = $props();
	let query = $state('');
	let input: HTMLInputElement | undefined = $state();

	$effect(() => {
		if (open) input?.focus();
		else query = '';
	});
</script>

<Sheet {open} {onclose} labelledby="add-sheet-title">
	<div class="content">
		<header>
			<h1 id="add-sheet-title">{nl.add.title}</h1>
			<button type="button" class="done" onclick={onclose}>{nl.add.done}</button>
		</header>

		<label class="search">
			<span class="visually-hidden">{nl.add.searchLabel}</span>
			<svg
				width="18"
				height="18"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
			</svg>
			<input
				bind:this={input}
				bind:value={query}
				type="search"
				enterkeyhint="done"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
			/>
		</label>
		<p class="hint">{nl.add.hint}</p>
	</div>

	<div class="actions">
		<button type="button" class="secondary">{nl.add.newRecipe}</button>
		<button type="button" class="secondary">{nl.add.pasteRecipe}</button>
	</div>
</Sheet>

<style>
	.content {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 12px var(--gutter);
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.done {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		padding: 0 14px;
		background: var(--c-surface);
		border: 2px solid var(--c-primary);
		border-radius: var(--radius);
		color: var(--c-muted);
	}

	.search input {
		flex: 1;
		min-width: 0;
		height: 100%;
		border: 0;
		outline: 0;
		background: none;
		color: var(--c-ink);
		font-size: 16px; /* ≥16px stops iOS zooming on focus */
	}

	.hint {
		margin: -6px 0 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
		padding: 0 var(--gutter) 20px;
	}

	.secondary {
		height: 48px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}
</style>

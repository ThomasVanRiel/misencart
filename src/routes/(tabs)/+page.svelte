<script lang="ts">
	import { pushState } from '$app/navigation';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let selectedId = $state<number>();
	const activeId = $derived(selectedId ?? data.lists[0]?.id);
</script>

<h1>{nl.list.title}</h1>

<div role="tablist" aria-label={nl.list.listsLabel} class="segmented">
	{#each data.lists as list (list.id)}
		<button
			type="button"
			role="tab"
			aria-selected={list.id === activeId}
			onclick={() => (selectedId = list.id)}
		>
			{nl.list.tabWithCount(nl.list.kind[list.kind], 0)}
		</button>
	{/each}
</div>

<button type="button" class="add-bar" onclick={() => void pushState('', { sheet: 'add' })}>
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
		<path d="M12 5v14M5 12h14" />
	</svg>
	{nl.list.addPlaceholder}
</button>

<div role="tabpanel" class="empty">
	<p>{nl.list.empty}</p>
</div>

<style>
	.segmented {
		display: flex;
		padding: 3px;
		background: var(--c-border);
		border-radius: var(--radius);
	}

	.segmented button {
		flex: 1;
		height: 38px;
		border: 0;
		border-radius: 9px;
		background: none;
		font-size: 14px;
		font-weight: 500;
		color: var(--c-muted-strong);
		cursor: pointer;
	}

	.segmented button[aria-selected='true'] {
		background: var(--c-surface);
		font-weight: 600;
		color: var(--c-ink);
	}

	.add-bar {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		padding: 0 14px;
		background: var(--c-surface);
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		color: var(--c-muted);
		font-size: 15px;
		text-align: left;
		cursor: text;
	}

	.empty {
		padding: 28px 16px;
		text-align: center;
		color: var(--c-muted);
	}

	.empty p {
		margin: 0;
	}
</style>

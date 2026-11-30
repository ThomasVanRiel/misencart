<script lang="ts">
	import { ui } from '#lib/client/ui.svelte.ts';
	import { useApp } from '#lib/client/view.ts';
	import EntryRow from '#lib/components/EntryRow.svelte';
	import { nl } from '#lib/i18n/nl.ts';

	const app = useApp();
	const view = $derived(app.view());
	const active = $derived(view.lists.find((l) => l.kind === ui.activeList) ?? view.lists[0]);
	const entries = $derived(view.entries.filter((e) => e.listId === active?.id));
</script>

<h1>{nl.list.title}</h1>

<div role="tablist" aria-label={nl.list.listsLabel} class="segmented">
	{#each view.lists as list (list.id)}
		<button
			type="button"
			role="tab"
			id="list-tab-{list.kind}"
			aria-controls="list-panel"
			aria-selected={list.id === active?.id}
			onclick={() => ui.setActiveList(list.kind)}
		>
			{nl.list.tabWithCount(nl.list.kind[list.kind], list.openCount)}
		</button>
	{/each}
</div>

<button type="button" class="add-bar" onclick={app.openAdd}>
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

<div role="tabpanel" id="list-panel" aria-labelledby="list-tab-{active?.kind}">
	{#if entries.length}
		<ul class="box">
			{#each entries as entry (entry.id)}
				<EntryRow
					{entry}
					ontick={() => void app.tick(entry)}
					onopen={() => void app.openEntry(entry)}
				/>
			{/each}
		</ul>
	{:else}
		<p class="empty">{nl.list.empty}</p>
	{/if}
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

	.box {
		margin: 0;
		padding: 0;
		list-style: none;
		background: var(--c-surface);
		border-radius: var(--radius-lg);
		border: 1px solid var(--c-border);
		overflow: hidden;
	}

	.empty {
		margin: 0;
		padding: 28px 16px;
		text-align: center;
		color: var(--c-muted);
	}
</style>

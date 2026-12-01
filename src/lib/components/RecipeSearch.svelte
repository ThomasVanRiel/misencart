<!--
	The recipe search box with a Filters button next to it; the filters (children) stay folded
	away until that button is tapped, or while some are on. Used by Recepten and Gedeelde recepten.
-->
<script lang="ts">
	import { SlidersHorizontal } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import { nl } from '#lib/i18n/nl.ts';

	interface Props {
		/** the search text */
		value: string;
		placeholder: string;
		/** input name, for a GET form */
		name?: string;
		/** how many filters are on */
		active: number;
		/** the filter fields */
		children: Snippet;
	}

	let { value = $bindable(), placeholder, name, active, children }: Props = $props();

	// open from the start when a link or a reload arrives with filters on
	let open = $state(false);
	let touched = $state(false);
	const shown = $derived(touched ? open : active > 0);
	const id = $props.id();
</script>

<div class="bar">
	<label class="search">
		<span class="visually-hidden">{placeholder}</span>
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
		<input type="search" {name} bind:value {placeholder} autocomplete="off" />
	</label>
	<button
		type="button"
		class="toggle"
		class:on={active > 0}
		aria-expanded={shown}
		aria-controls="{id}-filters"
		onclick={() => {
			open = !shown;
			touched = true;
		}}
	>
		<SlidersHorizontal size={18} aria-hidden="true" />
		<span>{nl.recipes.filtersOn(active)}</span>
	</button>
</div>

<div class="filters" id="{id}-filters" role="group" aria-label={nl.recipes.filters} hidden={!shown}>
	{@render children()}
</div>

<style>
	.bar {
		display: flex;
		gap: 8px;
	}

	.search {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		padding: 0 14px;
		background: var(--c-surface);
		border: 1px solid var(--c-border-strong);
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
		font-size: 16px;
		color: var(--c-ink);
	}

	.toggle {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 48px;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.toggle.on {
		border-color: var(--c-primary-border);
		background: var(--c-primary-tint);
		color: var(--c-primary-dark);
	}

	.filters {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		padding: 14px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
	}

	.filters[hidden] {
		display: none;
	}

	/* the fields, as the children use them */
	.filters :global(.field) {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		font-size: 13px;
		font-weight: 600;
	}

	.filters :global(.field input),
	.filters :global(.field select) {
		width: 100%;
		height: var(--touch);
		padding: 0 12px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 16px;
		font-weight: 400;
	}

	/* "Wis filters" / "Filteren", like "Recept plakken" / "Nieuw recept" */
	.filters :global(.actions) {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.filters :global(.wide) {
		grid-column: 1 / -1;
	}

	.filters :global(.secondary),
	.filters :global(.primary) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: var(--touch);
		padding: 0 14px;
		border-radius: var(--radius);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.filters :global(.secondary) {
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
	}

	.filters :global(.primary) {
		grid-column: 2;
		border: 0;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.filters :global(.primary:hover) {
		background: var(--c-primary-fill-hover);
	}
</style>

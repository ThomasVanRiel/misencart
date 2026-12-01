<!-- Add or change a product's date from the week menu (also products not in any recipe). -->
<script lang="ts">
	import { nl } from '#lib/i18n/nl.ts';
	import { createIndex } from '#lib/search.ts';
	import type { CatalogItem } from '#lib/types.ts';
	import type { IsoDate } from '#lib/week.ts';
	import DayWheel from './DayWheel.svelte';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		/** editing an existing date; undefined = adding */
		current?: { itemId: number; name: string; date: IsoDate; kind: 'use_by' | 'best_before' };
		catalog: CatalogItem[];
		today: IsoDate;
		/** under the title, e.g. "voor Pizza-avond" when dating a product for a meal */
		sub?: string;
		onclose: () => void;
		onsave: (
			item: { itemId: number } | { name: string },
			date: IsoDate,
			kind: 'use_by' | 'best_before'
		) => void;
		onclear: (itemId: number) => void;
	}

	let { open, current, catalog, today, sub, onclose, onsave, onclear }: Props = $props();
	let query = $state('');
	let picked = $state<{ itemId: number; name: string } | { name: string } | null>(null);
	let date = $state<IsoDate | null>(null);
	let kind = $state<'use_by' | 'best_before'>('use_by');

	$effect(() => {
		if (!open) return;
		picked = current ? { itemId: current.itemId, name: current.name } : null;
		date = current?.date ?? null;
		kind = current?.kind ?? 'use_by';
		query = '';
	});

	const index = $derived(createIndex(catalog));
	const results = $derived(query.trim() ? index.search(query, 5) : []);
	const exact = $derived(index.exact(query));
	const target = $derived(picked);
</script>

<Sheet {open} {onclose} labelledby="perishable-title" size="compact">
	<div class="content">
		<header>
			<div>
				<h1 id="perishable-title">{current?.name ?? nl.week.perishableSheet.title}</h1>
				{#if sub}<p class="sub">{sub}</p>{/if}
			</div>
			<button type="button" class="link" onclick={onclose}>{nl.sheet.close}</button>
		</header>

		{#if !current}
			<label class="field">
				<span>{nl.week.perishableSheet.product}</span>
				<input
					bind:value={query}
					oninput={() => (picked = null)}
					placeholder={nl.week.perishableSheet.search}
					autocomplete="off"
				/>
			</label>
			{#if !picked && query.trim()}
				<div class="chips">
					{#each results as r (r.item.id)}
						<button
							type="button"
							onclick={() => (picked = { itemId: r.item.id, name: r.item.name })}
						>
							{r.item.name}
						</button>
					{/each}
					{#if !exact}
						<button type="button" class="new" onclick={() => (picked = { name: query.trim() })}>
							+ {query.trim()}
						</button>
					{/if}
				</div>
			{/if}
		{/if}

		{#if target}
			<DayWheel
				from={today}
				value={date}
				label={nl.week.perishableSheet.date(target.name)}
				onchange={(d: IsoDate) => (date = d)}
			/>
			<div class="chips">
				<button type="button" aria-pressed={kind === 'use_by'} onclick={() => (kind = 'use_by')}>
					{nl.shop.useBy}
				</button>
				<button
					type="button"
					aria-pressed={kind === 'best_before'}
					onclick={() => (kind = 'best_before')}
				>
					{nl.shop.bestBefore}
				</button>
			</div>
			<button
				type="button"
				class="primary"
				disabled={!date}
				onclick={() =>
					date &&
					onsave(
						'itemId' in target ? { itemId: target.itemId } : { name: target.name },
						date,
						kind
					)}
			>
				{nl.week.perishableSheet.save}
			</button>
		{/if}

		{#if current}
			<button type="button" class="clear" onclick={() => onclear(current.itemId)}>
				{nl.week.perishableSheet.usedUp}
			</button>
		{/if}
	</div>
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 12px var(--gutter) 20px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.sub {
		margin: 2px 0 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	.link {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
	}

	.field input {
		height: 48px;
		padding: 0 14px;
		border: 2px solid var(--c-primary);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		font-weight: 400;
		outline: 0;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chips button {
		min-height: var(--touch);
		padding: 0 14px;
		border-radius: 22px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.chips button[aria-pressed='true'] {
		border-color: var(--c-primary);
		color: var(--c-primary-dark);
		font-weight: 600;
	}

	.chips .new {
		color: var(--c-primary-dark);
	}

	.primary {
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
	}

	.primary:disabled {
		opacity: 0.5;
	}

	.clear {
		align-self: center;
		min-height: var(--touch);
		padding: 0 10px;
		border: 0;
		background: none;
		color: var(--c-warn);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}
</style>

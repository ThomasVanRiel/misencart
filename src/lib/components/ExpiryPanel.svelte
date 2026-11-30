<!-- Optional date for a product in shop mode: quick day chips, any date, and the kind of date. -->
<script lang="ts">
	import { nl } from '#lib/i18n/nl.ts';
	import type { EntryView } from '#lib/types.ts';
	import DayWheel from './DayWheel.svelte';
	import type { IsoDate } from '#lib/week.ts';

	interface Props {
		entry: EntryView;
		today: IsoDate;
		/** opened automatically because this product was dated before */
		asked: boolean;
		onset: (date: IsoDate | null, kind: 'use_by' | 'best_before') => void;
		onclose: () => void;
	}

	let { entry, today, asked, onset, onclose }: Props = $props();
	// starting kind: the current date's, else the one used last time
	// follows the product's current date kind (else the one used last time); the toggle overrides it
	let kind = $derived<'use_by' | 'best_before'>(
		entry.expiry?.kind ?? entry.datedBefore ?? 'use_by'
	);
	const current = $derived(entry.expiry?.date ?? null);

	function setKind(value: 'use_by' | 'best_before') {
		kind = value;
		if (current) onset(current, value);
	}
</script>

<div class="panel">
	<span class="ask">{asked ? nl.shop.expiryAskWhy : nl.shop.expiryAsk}</span>
	<DayWheel
		from={today}
		value={current}
		label={nl.shop.expiryDateLabel(entry.name)}
		onchange={(date: IsoDate) => onset(date, kind)}
	/>
	<div class="chips">
		<button
			type="button"
			class="small"
			aria-pressed={kind === 'use_by'}
			onclick={() => setKind('use_by')}
		>
			{nl.shop.useBy}
		</button>
		<button
			type="button"
			class="small"
			aria-pressed={kind === 'best_before'}
			onclick={() => setKind('best_before')}
		>
			{nl.shop.bestBefore}
		</button>
		{#if current}
			<button type="button" class="small clear" onclick={() => onset(null, kind)}>
				{nl.shop.expiryClear}
			</button>
		{/if}
		<button type="button" class="small close" onclick={onclose}>{nl.shop.expiryClose}</button>
	</div>
</div>

<style>
	.panel {
		grid-column: 1 / -1;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 0 16px 12px 58px;
		background: var(--c-primary-tint);
	}

	.ask {
		font-size: 12px;
		color: var(--c-primary-dark);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	button {
		height: 40px;
		padding: 0 10px;
		border-radius: 20px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 13px;
		font-weight: 500;
		white-space: nowrap;
		cursor: pointer;
	}

	button[aria-pressed='true'] {
		border-color: var(--c-primary);
		color: var(--c-primary-dark);
		font-weight: 600;
	}

	.small {
		height: 36px;
		font-size: 12px;
	}

	.clear {
		border: 0;
		background: none;
		color: var(--c-warn);
	}

	.close {
		margin-left: auto;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-weight: 600;
	}
</style>

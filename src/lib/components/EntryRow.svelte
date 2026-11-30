<script lang="ts">
	import { shortWeekday } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { formatQty } from '#lib/quantity.ts';
	import type { EntryView } from '#lib/types.ts';

	interface Props {
		entry: EntryView;
		/** a pause in the walk comes before this item */
		gapBefore?: boolean;
		ontick: () => void;
		onopen: () => void;
	}

	let { entry, gapBefore = false, ontick, onopen }: Props = $props();
	const qty = $derived(formatQty(entry.qty));
	const source = $derived(
		[
			entry.meals.join(', '),
			entry.addedBy.length ? nl.list.addedBy(entry.addedBy) : '',
			entry.notBought
				? nl.list.notBoughtOn(
						shortWeekday(entry.notBought.at),
						entry.notBought.reason ? nl.shop.reasonsLower[entry.notBought.reason] : null
					)
				: ''
		]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<li class:pending={entry.pending} class:gap={gapBefore} aria-busy={entry.pending || undefined}>
	<button type="button" class="tick" aria-label={nl.list.tick(entry.name)} onclick={ontick}>
		<span class="circle" aria-hidden="true"></span>
	</button>
	<button type="button" class="body" aria-label={nl.list.edit(entry.name)} onclick={onopen}>
		<span class="name">
			{entry.name}{#if qty}&nbsp;<b>{qty}</b>{/if}
		</span>
		{#if source}<span class="sub">{source}</span>{/if}
	</button>
</li>

<style>
	li {
		display: flex;
		align-items: stretch;
		min-height: 52px;
		border-bottom: 1px solid var(--c-border);
	}

	li:last-child {
		border-bottom: 0;
	}

	.gap {
		border-top: 6px solid var(--c-ground);
	}

	.pending {
		opacity: 0.7;
	}

	button {
		border: 0;
		background: none;
		cursor: pointer;
		text-align: left;
	}

	.tick {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 50px;
		padding-left: 4px;
	}

	.circle {
		width: 22px;
		height: 22px;
		border-radius: 12px;
		border: 1.5px solid var(--c-control);
	}

	.tick:hover .circle {
		border-color: var(--c-primary);
	}

	.body {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 1px;
		padding: 6px 14px 6px 0;
		font-size: 15px;
	}

	b {
		font-weight: 600;
	}

	.sub {
		font-size: 12px;
		color: var(--c-muted);
	}
</style>

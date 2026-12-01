<!-- Edit one list entry: amount, tick off, remove. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { qtyToText } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { parseQtyText } from '#lib/parse.ts';
	import type { EntryView } from '#lib/types.ts';
	import type { Qty } from '#lib/quantity.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		entry: EntryView | undefined;
		onclose: () => void;
		onsave: (qty: Qty) => void;
		ontick: () => void;
		onremove: () => void;
	}

	let { open, entry, onclose, onsave, ontick, onremove }: Props = $props();
	let text = $state('');
	let invalid = $state(false);

	// Initialise the field when the sheet opens (or shows another entry), not on every live
	// refresh: someone else's change must not wipe what is being typed.
	const openId = $derived(open ? entry?.id : undefined);
	$effect(() => {
		if (openId === undefined) return;
		untrack(() => {
			text = entry ? qtyToText(entry.qty) : '';
			invalid = false;
		});
	});

	function save(event: SubmitEvent) {
		event.preventDefault();
		const qty = parseQtyText(text);
		if (!qty) {
			invalid = true;
			return;
		}
		onsave(qty);
	}
</script>

<Sheet {open} {onclose} labelledby="entry-sheet-title" size="compact">
	{#if entry}
		<form class="content" onsubmit={save}>
			<header>
				<h1 id="entry-sheet-title">{entry.name}</h1>
				<button type="button" class="link" onclick={onclose}>{nl.sheet.close}</button>
			</header>

			<label class="field">
				<span class="label">{nl.entry.qtyLabel}</span>
				<input
					bind:value={text}
					oninput={() => (invalid = false)}
					inputmode="text"
					autocomplete="off"
					aria-invalid={invalid}
					aria-describedby="entry-qty-hint"
				/>
				<span id="entry-qty-hint" class="hint" class:error={invalid}>
					{invalid ? nl.entry.qtyInvalid : nl.entry.qtyHint}
				</span>
			</label>

			<button type="submit" class="primary">{nl.entry.save}</button>
			<div class="row">
				<button type="button" class="secondary" onclick={ontick}>{nl.entry.tick}</button>
				<button type="button" class="secondary danger" onclick={onremove}>{nl.entry.remove}</button>
			</div>
		</form>
	{/if}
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
		gap: 12px;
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
	}

	.label {
		font-size: 13px;
		font-weight: 600;
	}

	input {
		height: 48px;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
	}

	input:focus {
		outline: 0;
		border: 2px solid var(--c-primary);
		padding: 0 13px;
	}

	input[aria-invalid='true'] {
		border-color: var(--c-warn);
	}

	.hint {
		font-size: 12px;
		color: var(--c-muted);
	}

	.hint.error {
		color: var(--c-warn);
	}

	.row {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.primary,
	.secondary {
		height: 48px;
		border-radius: var(--radius);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	.primary {
		border: 0;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.secondary {
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
	}

	.danger {
		color: var(--c-warn);
	}
</style>

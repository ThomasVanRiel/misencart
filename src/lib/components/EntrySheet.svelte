<!-- Edit one list entry: amount, tick off, remove; and its product's category. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { qtyToText } from '#lib/format.ts';
	import { t } from '#lib/i18n/index.ts';
	import { parseQtyText } from '#lib/parse.ts';
	import type { CategoryView, EntryView } from '#lib/types.ts';
	import type { Qty } from '#lib/quantity.ts';
	import CategoryPicker from './CategoryPicker.svelte';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		entry: EntryView | undefined;
		onclose: () => void;
		onsave: (qty: Qty) => void;
		ontick: () => void;
		onremove: () => void;
		categories: CategoryView[];
		/** applies right away, not on "Opslaan" */
		onpickcategory: (categoryId: number | null) => void;
		oncreatecategory: (name: string) => void;
	}

	let {
		open,
		entry,
		onclose,
		onsave,
		ontick,
		onremove,
		categories,
		onpickcategory,
		oncreatecategory
	}: Props = $props();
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
		<div class="content">
			<form class="content-form" onsubmit={save}>
				<header>
					<h1 id="entry-sheet-title">{entry.name}</h1>
					<button type="button" class="link" onclick={onclose}>{t.sheet.close}</button>
				</header>

				<label class="field">
					<span class="label">{t.entry.qtyLabel}</span>
					<input
						bind:value={text}
						oninput={() => (invalid = false)}
						inputmode="text"
						autocomplete="off"
						aria-invalid={invalid}
						aria-describedby="entry-qty-hint"
					/>
					<span id="entry-qty-hint" class="hint" class:error={invalid}>
						{invalid ? t.entry.qtyInvalid : t.entry.qtyHint}
					</span>
				</label>

				<button type="submit" class="primary">{t.entry.save}</button>
				<div class="row">
					<button type="button" class="secondary" onclick={ontick}>{t.entry.tick}</button>
					<button type="button" class="secondary danger" onclick={onremove}>
						{t.entry.remove}
					</button>
				</div>
			</form>
			<CategoryPicker
				{categories}
				value={entry.categoryId}
				onpick={onpickcategory}
				oncreate={oncreatecategory}
			/>
		</div>
	{/if}
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 12px var(--gutter) 20px;
	}

	.content-form {
		display: flex;
		flex-direction: column;
		gap: 14px;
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

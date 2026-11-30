<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Toast from '#lib/components/Toast.svelte';
	import { qtyToText } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import { parseInput, parseQtyText } from '#lib/parse.ts';
	import type { Qty } from '#lib/quantity.ts';
	import type { RecipeInput } from '#lib/recipes.ts';
	import { confidentMatch, createIndex } from '#lib/search.ts';
	import type { CatalogItem } from '#lib/types.ts';
	import type { PageProps } from './$types';

	interface Row {
		key: number;
		item: { id: number; name: string } | { name: string };
		qtyText: string;
		qty: Qty;
		invalid: boolean;
		optional: boolean;
	}

	let { data }: PageProps = $props();
	let nextKey = 0;

	// The editor owns its copy of the recipe; later data refreshes must not reset the form.
	const initial = untrack(() => $state.snapshot(data.recipe));
	let name = $state(initial?.name ?? '');
	let servings = $state<number | null>(initial?.servings ?? 4);
	let instructions = $state(initial?.instructions ?? '');
	let rows = $state<Row[]>(
		(initial?.ingredients ?? []).map((i) => ({
			key: nextKey++,
			item: { id: i.itemId, name: i.name },
			qtyText: qtyToText(i.qty),
			qty: i.qty,
			invalid: false,
			optional: i.optional
		}))
	);
	let adding = $state('');
	let nameError = $state(false);
	let saving = $state(false);

	const index = $derived(createIndex(data.catalog));
	const addLines = $derived(parseInput(adding));
	const suggestions = $derived(addLines.length === 1 ? index.search(addLines[0].name, 4) : []);

	function pushLine(line: { name: string; qty: Qty }, item?: CatalogItem) {
		const match =
			item ?? index.exact(line.name) ?? confidentMatch(index.search(line.name, 3))?.item;
		rows.push({
			key: nextKey++,
			item: match ? { id: match.id, name: match.name } : { name: line.name },
			qtyText: qtyToText(line.qty),
			qty: line.qty,
			invalid: false,
			optional: false
		});
	}

	function addFromInput(event?: KeyboardEvent) {
		if (event && (event.key !== 'Enter' || event.shiftKey || event.isComposing)) return;
		event?.preventDefault();
		for (const line of addLines) pushLine(line);
		adding = '';
	}

	function pick(item: CatalogItem) {
		if (!addLines[0]) return;
		pushLine(addLines[0], item);
		adding = '';
	}

	function updateQty(row: Row) {
		const qty = parseQtyText(row.qtyText);
		row.invalid = qty === null;
		if (qty) row.qty = qty;
	}

	async function save() {
		if (!name.trim()) {
			nameError = true;
			return;
		}
		if (rows.some((r) => r.invalid)) return;
		saving = true;
		const input: RecipeInput = {
			id: initial?.id,
			name: name.trim(),
			servings,
			instructions: instructions.trim() || null,
			ingredients: rows.map((r) => ({
				item: 'id' in r.item ? { id: r.item.id } : { name: r.item.name },
				qty: $state.snapshot(r.qty),
				optional: r.optional
			}))
		};
		const res = await fetch('/api/recipes', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(input)
		}).catch(() => null);
		saving = false;
		if (!res?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.saved(input.name));
		await goto(resolve('/(tabs)/recipes'));
	}

	async function remove() {
		if (!initial || !confirm(nl.recipe.confirmDelete)) return;
		const res = await fetch(`/api/recipes/${initial.id}`, { method: 'DELETE' }).catch(() => null);
		if (!res?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.deleted(initial.name));
		await goto(resolve('/(tabs)/recipes'));
	}

	async function addToList() {
		if (!initial) return;
		const [result] = await sync.send({
			id: newMutationId(),
			type: 'plan_meal',
			recipeId: initial.id
		});
		if (result?.ok) await goto(resolve('/check'));
		else toasts.show(nl.common.failed);
	}
</script>

<svelte:head><title>{initial?.name ?? nl.recipe.newTitle}</title></svelte:head>

<main>
	<div class="top">
		<a href={resolve('/(tabs)/recipes')} class="back">{nl.recipe.back}</a>
		<button type="button" class="save" disabled={saving} onclick={save}>{nl.recipe.save}</button>
	</div>

	<h1 class="visually-hidden">{initial?.name ?? nl.recipe.newTitle}</h1>

	<div class="name-row">
		<label class="field name">
			<span>{nl.recipe.name}</span>
			<input
				bind:value={name}
				oninput={() => (nameError = false)}
				maxlength="80"
				aria-invalid={nameError}
				aria-describedby={nameError ? 'name-error' : undefined}
			/>
		</label>
		<div class="field">
			<span id="servings-label">{nl.recipe.servings}</span>
			<div class="stepper" role="group" aria-labelledby="servings-label">
				<button
					type="button"
					aria-label={nl.recipe.fewer}
					disabled={(servings ?? 1) <= 1}
					onclick={() => (servings = Math.max(1, (servings ?? 1) - 1))}
				>
					−
				</button>
				<span aria-live="polite">{servings ?? '–'}</span>
				<button
					type="button"
					aria-label={nl.recipe.more}
					onclick={() => (servings = Math.min(100, (servings ?? 0) + 1))}
				>
					+
				</button>
			</div>
		</div>
	</div>
	{#if nameError}<p id="name-error" class="error">{nl.recipe.nameRequired}</p>{/if}

	<section>
		<div class="head">
			<h2>{nl.recipe.ingredients}</h2>
			<span>{nl.recipe.optionalHint}</span>
		</div>
		{#if rows.length}
			<ul class="box">
				{#each rows as row, i (row.key)}
					<li class="ing">
						<input
							class="amt"
							bind:value={row.qtyText}
							onchange={() => updateQty(row)}
							aria-label={nl.recipe.amountLabel(row.item.name)}
							aria-invalid={row.invalid}
						/>
						<span class="nm">
							{row.item.name}
							{#if !('id' in row.item)}<span class="new">{nl.recipe.isNew}</span>{/if}
						</span>
						<button
							type="button"
							class="opt"
							role="switch"
							aria-checked={row.optional}
							aria-label={nl.recipe.optionalLabel(row.item.name)}
							onclick={() => (row.optional = !row.optional)}
						>
							<span class="sw" class:on={row.optional}><span></span></span>{nl.recipe.optional}
						</button>
						<button
							type="button"
							class="rm"
							aria-label={nl.recipe.removeIngredient(row.item.name)}
							onclick={() => rows.splice(i, 1)}
						>
							<svg
								width="16"
								height="16"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2.2"
								stroke-linecap="round"
								aria-hidden="true"
							>
								<path d="M6 6l12 12M18 6L6 18" />
							</svg>
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="empty">{nl.recipe.noIngredients}</p>
		{/if}

		<label class="adder">
			<span class="visually-hidden">{nl.recipe.addIngredientLabel}</span>
			<textarea
				bind:value={adding}
				onkeydown={addFromInput}
				rows="1"
				placeholder="{nl.recipe.addIngredient} · {nl.recipe.addIngredientHint}"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"></textarea>
		</label>
		{#if suggestions.length}
			<div class="suggest">
				{#each suggestions as s (s.item.id)}
					<button type="button" onclick={() => pick(s.item)}>{s.item.name}</button>
				{/each}
			</div>
		{/if}
	</section>

	<details>
		<summary>{nl.recipe.instructions}</summary>
		<label class="field">
			<span>{nl.recipe.instructionsLabel}</span>
			<textarea bind:value={instructions} rows="8"></textarea>
		</label>
		{#if initial?.originalText}
			<h3>{nl.recipe.originalText}</h3>
			<pre>{initial.originalText}</pre>
		{/if}
	</details>

	{#if initial}
		<button type="button" class="list" onclick={addToList}>{nl.recipe.addToList}</button>
		<button type="button" class="delete" onclick={remove}>{nl.recipe.delete}</button>
	{/if}
</main>

<Toast />

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 12px var(--gutter) 32px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.back {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
	}

	.save {
		height: var(--touch);
		padding: 0 18px;
		border: 0;
		border-radius: 10px;
		background: var(--c-primary);
		color: #fff;
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.name-row {
		display: flex;
		gap: 10px;
		align-items: flex-end;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
	}

	.field.name {
		flex: 1;
		min-width: 0;
	}

	.field input,
	.field textarea {
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 17px;
		font-weight: 600;
	}

	.field input {
		height: 46px;
	}

	.field textarea {
		padding: 10px 14px;
		font-size: 15px;
		font-weight: 400;
		resize: vertical;
	}

	[aria-invalid='true'] {
		border-color: var(--c-warn) !important;
	}

	.error {
		margin: -6px 0 0;
		font-size: 13px;
		color: var(--c-warn);
	}

	.stepper {
		display: flex;
		align-items: center;
		height: 46px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
	}

	.stepper button {
		width: 44px;
		height: 44px;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 18px;
		font-weight: 600;
		cursor: pointer;
	}

	.stepper button:disabled {
		color: var(--c-control);
	}

	.stepper span {
		width: 24px;
		text-align: center;
		font-weight: 600;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.head {
		display: flex;
		justify-content: space-between;
		font-size: 12px;
		color: var(--c-muted);
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
		color: var(--c-ink);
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

	.ing {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 52px;
		padding: 4px 4px 4px 8px;
		border-bottom: 1px solid var(--c-border);
	}

	.ing:last-child {
		border-bottom: 0;
	}

	.amt {
		width: 72px;
		flex: none;
		height: 40px;
		padding: 0 8px;
		border: 1px solid transparent;
		border-radius: 8px;
		background: none;
		font-size: 14px;
		font-weight: 600;
	}

	.amt:hover,
	.amt:focus {
		border-color: var(--c-border-strong);
		outline: 0;
	}

	.nm {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		font-size: 15px;
	}

	.new {
		font-size: 11px;
		color: var(--c-muted);
	}

	.opt {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		font-size: 12px;
		font-weight: 500;
		color: var(--c-muted);
		cursor: pointer;
	}

	.opt[aria-checked='true'] {
		color: var(--c-primary-dark);
	}

	.sw {
		position: relative;
		flex: none;
		width: 30px;
		height: 18px;
		border-radius: 9px;
		background: var(--c-border-strong);
		transition: background 120ms;
	}

	.sw span {
		position: absolute;
		top: 2px;
		left: 2px;
		width: 14px;
		height: 14px;
		border-radius: 7px;
		background: #fff;
		transition: left 120ms;
	}

	.sw.on {
		background: var(--c-primary);
	}

	.sw.on span {
		left: 14px;
	}

	.rm {
		flex: none;
		width: var(--touch);
		height: var(--touch);
		border: 0;
		background: none;
		color: var(--c-control);
		cursor: pointer;
	}

	.rm:hover {
		color: var(--c-warn);
	}

	.empty {
		margin: 0;
		font-size: 14px;
		color: var(--c-muted);
	}

	.adder textarea {
		width: 100%;
		min-height: 46px;
		max-height: 200px;
		padding: 12px 14px;
		border: 1px dashed var(--c-control);
		border-radius: var(--radius);
		background: none;
		font-size: 16px;
		line-height: 20px;
		resize: none;
		field-sizing: content;
	}

	.adder textarea::placeholder {
		color: var(--c-primary-dark);
		font-weight: 500;
	}

	.adder textarea:focus {
		outline: 0;
		border: 2px solid var(--c-primary);
		background: var(--c-surface);
	}

	.suggest {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.suggest button {
		min-height: 40px;
		padding: 0 12px;
		border: 1px solid var(--c-primary);
		border-radius: 20px;
		background: var(--c-surface);
		color: var(--c-primary-dark);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	details {
		border: 1px solid var(--c-border);
		border-radius: var(--radius);
		background: var(--c-surface);
	}

	summary {
		display: flex;
		align-items: center;
		min-height: 46px;
		padding: 0 14px;
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	details[open] {
		padding-bottom: 14px;
	}

	details > :not(summary) {
		margin: 0 14px;
	}

	h3 {
		margin-top: 14px !important;
		font-size: 13px;
	}

	pre {
		white-space: pre-wrap;
		font-family: var(--font-body);
		font-size: 14px;
		color: var(--c-muted);
	}

	.list {
		height: 48px;
		border: 1px solid var(--c-primary);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-primary-dark);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	.delete {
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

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
	import { parseInput, parseQtyText, type ParsedLine } from '#lib/parse.ts';
	import type { Qty } from '#lib/quantity.ts';
	import type { RecipeInput } from '#lib/recipes.ts';
	import { confidentMatch, createIndex } from '#lib/search.ts';
	import type { CatalogItem } from '#lib/types.ts';
	import { dayLong } from '#lib/week.ts';
	import type { PageProps } from './$types';

	interface Row {
		key: number;
		/** a product line… */
		item: { id: number; name: string } | { name: string } | null;
		/** …or a sub-recipe ("bolognese ×1") */
		recipe: { id: number; name: string } | null;
		qtyText: string;
		qty: Qty;
		multiplier: number;
		invalid: boolean;
		optional: boolean;
	}

	let { data }: PageProps = $props();
	let nextKey = 0;

	const factorText = (m: number) => `×${String(m).replace('.', ',')}`;
	const rowName = (row: Row) => row.recipe?.name ?? row.item?.name ?? '';

	// The editor owns its copy of the recipe; later data refreshes must not reset the form.
	const initial = untrack(() => $state.snapshot(data.recipe));
	const initialShare = untrack(() => $state.snapshot(data.share));
	/** "Maak er een recept van": the free-text meal this new recipe is for */
	const forMeal = untrack(() => data.forMeal);
	let name = $state(initial?.name ?? forMeal?.title ?? '');
	let servings = $state<number | null>(initial?.servings ?? 4);
	let minutesText = $state(initial?.minutes ? String(initial.minutes) : '');
	let instructions = $state(initial?.instructions ?? '');
	let shared = $state(!!initialShare);
	let author = $state(untrack(() => initialShare?.author ?? data.me ?? ''));
	let rows = $state<Row[]>(
		[
			...(initial?.ingredients ?? []).map((i) => ({
				position: i.position,
				row: {
					key: 0,
					item: { id: i.itemId, name: i.name },
					recipe: null,
					qtyText: qtyToText(i.qty),
					qty: i.qty,
					multiplier: 1,
					invalid: false,
					optional: i.optional
				} satisfies Row
			})),
			...(initial?.components ?? []).map((c) => ({
				position: c.position,
				row: {
					key: 0,
					item: null,
					recipe: { id: c.recipeId, name: c.name },
					qtyText: factorText(c.multiplier),
					qty: [],
					multiplier: c.multiplier,
					invalid: false,
					optional: c.optional
				} satisfies Row
			}))
		]
			.sort((a, b) => a.position - b.position)
			.map(({ row }) => ({ ...row, key: nextKey++ }))
	);
	let adding = $state('');
	let nameError = $state(false);
	let minutesError = $state(false);
	let saving = $state(false);

	const index = $derived(createIndex(data.catalog));
	const recipeIndex = $derived(createIndex(data.recipes));
	const addLines = $derived(parseInput(adding));
	const suggestions = $derived(addLines.length === 1 ? index.search(addLines[0].name, 4) : []);
	const recipeSuggestions = $derived(
		addLines.length === 1 ? recipeIndex.search(addLines[0].name, 2) : []
	);

	/** "2 bolognese" → twice the sub-recipe */
	function lineFactor(line: ParsedLine): number {
		return line.qty.length === 1 && line.qty[0].unit === null && line.qty[0].value > 0
			? line.qty[0].value
			: 1;
	}

	function pushRecipe(line: ParsedLine, recipe: { id: number; name: string }) {
		const multiplier = lineFactor(line);
		rows.push({
			key: nextKey++,
			item: null,
			recipe: { id: recipe.id, name: recipe.name },
			qtyText: factorText(multiplier),
			qty: [],
			multiplier,
			invalid: false,
			optional: false
		});
	}

	function pushLine(line: ParsedLine, item?: CatalogItem) {
		const exact = item ?? index.exact(line.name);
		const recipe = !exact ? recipeIndex.exact(line.name) : undefined;
		if (recipe) return pushRecipe(line, recipe);
		const match = exact ?? confidentMatch(index.search(line.name, 3))?.item;
		rows.push({
			key: nextKey++,
			item: match ? { id: match.id, name: match.name } : { name: line.name },
			recipe: null,
			qtyText: qtyToText(line.qty),
			qty: line.qty,
			multiplier: 1,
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

	function pickRecipe(recipe: { id: number; name: string }) {
		if (!addLines[0]) return;
		pushRecipe(addLines[0], recipe);
		adding = '';
	}

	function updateQty(row: Row) {
		const qty = parseQtyText(row.qtyText);
		if (row.recipe) {
			const factor =
				qty && !qty.length ? 1 : qty?.length === 1 && qty[0].unit === null ? qty[0].value : 0;
			row.invalid = !(factor > 0 && factor <= 20);
			if (!row.invalid) row.multiplier = factor;
			return;
		}
		row.invalid = qty === null;
		if (qty) row.qty = qty;
	}

	function parseMinutes(): number | null | undefined {
		const text = minutesText.trim();
		if (!text) return null;
		const n = Number(text);
		return Number.isSafeInteger(n) && n > 0 && n <= 10080 ? n : undefined;
	}

	async function save() {
		if (!name.trim()) {
			nameError = true;
			return;
		}
		const minutes = parseMinutes();
		minutesError = minutes === undefined;
		if (minutesError || rows.some((r) => r.invalid)) return;
		saving = true;
		const input: RecipeInput = {
			id: initial?.id,
			name: name.trim(),
			servings,
			minutes,
			instructions: instructions.trim() || null,
			ingredients: rows.map((r) =>
				r.recipe
					? { recipe: { id: r.recipe.id }, multiplier: r.multiplier, optional: r.optional }
					: {
							item: r.item && 'id' in r.item ? { id: r.item.id } : { name: rowName(r) },
							qty: $state.snapshot(r.qty),
							optional: r.optional
						}
			),
			share: shared ? { author: author.trim() || null } : initialShare ? null : undefined
		};
		const res = await fetch('/api/recipes', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(input)
		}).catch(() => null);
		saving = false;
		if (!res?.ok) {
			const loop = res?.status === 400 && /loop|deep/.test(await res.text().catch(() => ''));
			toasts.show(loop ? nl.recipe.loop : nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.saved(input.name));
		if (forMeal && !initial) {
			const { id } = (await res.json()) as { id: number };
			await sync.send({
				id: newMutationId(),
				type: 'link_meal_recipe',
				mealId: forMeal.id,
				recipeId: id
			});
			await goto(resolve('/(tabs)/week'));
			return;
		}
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

	async function makeCopy() {
		if (!initial) return;
		const res = await fetch(`/api/recipes/${initial.id}/unlink`, { method: 'POST' }).catch(
			() => null
		);
		if (!res?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.copied);
		// reload so the editor starts from the (now own) recipe
		window.location.reload();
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

{#snippet removeIcon()}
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
{/snippet}

{#snippet usedInList()}
	{#if data.usedIn.length}
		<p class="used-in">
			{nl.recipe.usedIn}:
			{#each data.usedIn as parent, i (parent.id)}
				{#if i},
				{/if}<a href={resolve('/recipes/[id]', { id: String(parent.id) })}>{parent.name}</a>
			{/each}
		</p>
	{/if}
{/snippet}

{#if initial && data.linked}
	<!-- A recipe another family shares: read-only, follows the original. -->
	<main>
		<div class="top">
			<a href={resolve('/(tabs)/recipes')} class="back">{nl.recipe.back}</a>
		</div>
		<h1 class="title">{initial.name}</h1>
		<div class="linked-note">
			<strong>{nl.recipe.linkedBy(data.linked.author)}</strong>
			<span>{nl.recipe.linkedHint}</span>
			<a href={resolve('/public/[id]', { id: String(data.linked.publicId) })}>
				{nl.recipe.shareView}
			</a>
		</div>
		<p class="meta">
			{#if initial.servings}{nl.shared.servings(initial.servings)}{/if}
			{#if initial.servings && initial.minutes}
				·
			{/if}
			{#if initial.minutes}{nl.shared.minutes(initial.minutes)}{/if}
		</p>

		<section>
			<h2>{nl.recipe.ingredients}</h2>
			<ul class="box">
				{#each rows as row (row.key)}
					<li class="ing">
						<span class="amt ro">{row.recipe ? factorText(row.multiplier) : row.qtyText}</span>
						<span class="nm">
							{#if row.recipe}
								<a href={resolve('/recipes/[id]', { id: String(row.recipe.id) })}>
									{row.recipe.name}
								</a>
								<span class="new">{nl.recipe.isRecipe}</span>
							{:else}
								{rowName(row)}
							{/if}
						</span>
						{#if row.optional}<span class="new">{nl.recipe.optional}</span>{/if}
					</li>
				{/each}
			</ul>
		</section>

		{#if initial.instructions}
			<section>
				<h2>{nl.recipe.instructionsLabel}</h2>
				<pre class="steps">{initial.instructions}</pre>
			</section>
		{/if}
		{@render usedInList()}

		<button type="button" class="list" onclick={addToList}>{nl.recipe.addToList}</button>
		<button type="button" class="secondary" onclick={makeCopy}>{nl.recipe.copy}</button>
		<p class="hint">{nl.recipe.copyHint}</p>
		<button type="button" class="delete" onclick={remove}>{nl.recipe.removeLinked}</button>
	</main>
{:else}
	<main>
		<div class="top">
			<a href={resolve('/(tabs)/recipes')} class="back">{nl.recipe.back}</a>
			<button type="button" class="save" disabled={saving} onclick={save}>{nl.recipe.save}</button>
		</div>

		<h1 class="visually-hidden">{initial?.name ?? nl.recipe.newTitle}</h1>
		{#if forMeal && !initial}
			<p class="for-meal">
				{nl.recipe.forMeal(forMeal.title, forMeal.date ? dayLong(forMeal.date) : '')}
			</p>
		{/if}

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
			<label class="field time">
				<span>{nl.recipe.minutes}</span>
				<span class="with-unit">
					<input
						bind:value={minutesText}
						oninput={() => (minutesError = false)}
						inputmode="numeric"
						maxlength="5"
						aria-label={nl.recipe.minutesLabel}
						aria-invalid={minutesError}
					/>
					<span aria-hidden="true">{nl.recipe.minutesUnit}</span>
				</span>
			</label>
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
								aria-label={row.recipe
									? nl.recipe.factorLabel(rowName(row))
									: nl.recipe.amountLabel(rowName(row))}
								title={row.recipe ? nl.recipe.factorHint : undefined}
								aria-invalid={row.invalid}
							/>
							<span class="nm">
								{rowName(row)}
								{#if row.recipe}<span class="new">{nl.recipe.isRecipe}</span>
								{:else if row.item && !('id' in row.item)}<span class="new">
										{nl.recipe.isNew}
									</span>{/if}
							</span>
							<button
								type="button"
								class="opt"
								role="switch"
								aria-checked={row.optional}
								aria-label={nl.recipe.optionalLabel(rowName(row))}
								onclick={() => (row.optional = !row.optional)}
							>
								<span class="sw" class:on={row.optional}><span></span></span>{nl.recipe.optional}
							</button>
							<button
								type="button"
								class="rm"
								aria-label={nl.recipe.removeIngredient(rowName(row))}
								onclick={() => rows.splice(i, 1)}
							>
								{@render removeIcon()}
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
			{#if suggestions.length || recipeSuggestions.length}
				<div class="suggest">
					{#each suggestions as s (s.item.id)}
						<button type="button" onclick={() => pick(s.item)}>{s.item.name}</button>
					{/each}
					{#each recipeSuggestions as s (s.item.id)}
						<button type="button" class="is-recipe" onclick={() => pickRecipe(s.item)}>
							{s.item.name} <small>{nl.recipe.isRecipe}</small>
						</button>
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

		<div class="share">
			<button
				type="button"
				class="share-toggle"
				role="switch"
				aria-checked={shared}
				onclick={() => (shared = !shared)}
			>
				<span class="label">{nl.recipe.share}</span>
				<span class="sw" class:on={shared}><span></span></span>
			</button>
			<p class="hint">{nl.recipe.shareHint}</p>
			{#if shared}
				<label class="field">
					<span>{nl.recipe.shareAuthor}</span>
					<input bind:value={author} maxlength="60" autocomplete="off" />
				</label>
				{#if rows.some((r) => r.recipe)}<p class="hint">{nl.recipe.shareSubs}</p>{/if}
			{/if}
			{#if initialShare}
				<a href={resolve('/public/[id]', { id: String(initialShare.publicId) })}>
					{nl.recipe.shareView}
				</a>
			{/if}
		</div>

		{@render usedInList()}

		{#if initial}
			<button type="button" class="list" onclick={addToList}>{nl.recipe.addToList}</button>
			<button type="button" class="delete" onclick={remove}>{nl.recipe.delete}</button>
		{/if}
	</main>
{/if}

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
		flex-wrap: wrap;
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
		flex: 1 1 100%;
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

	.for-meal {
		margin: 0;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
		font-size: 13px;
		color: var(--c-primary-dark);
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
	.field.time {
		width: 92px;
		flex: none;
	}

	.with-unit {
		position: relative;
		display: flex;
	}

	.with-unit input {
		width: 100%;
		padding-right: 34px;
	}

	.with-unit span {
		position: absolute;
		right: 10px;
		top: 50%;
		transform: translateY(-50%);
		font-size: 13px;
		font-weight: 500;
		color: var(--c-muted);
	}

	.title {
		font-size: 26px;
	}

	.meta {
		margin: -6px 0 0;
		font-size: 14px;
		color: var(--c-muted);
	}

	.amt.ro {
		display: inline-flex;
		align-items: center;
	}

	.suggest .is-recipe small {
		font-size: 11px;
		color: var(--c-muted);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.linked-note {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
		font-size: 14px;
	}

	.linked-note a {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		font-weight: 600;
	}

	.share {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 4px 14px 14px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius);
		background: var(--c-surface);
	}

	.share a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		font-size: 14px;
		font-weight: 600;
	}

	.share-toggle {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: 48px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--c-ink);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	.hint {
		margin: 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	.used-in {
		margin: 0;
		font-size: 14px;
		color: var(--c-muted);
	}

	.steps {
		margin: 0;
		color: var(--c-ink);
	}

	.secondary {
		height: 48px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}
</style>

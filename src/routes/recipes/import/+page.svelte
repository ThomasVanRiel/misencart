<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Toast from '#lib/components/Toast.svelte';
	import { qtyToText } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { parseQtyText } from '#lib/parse.ts';
	import { formatQty } from '#lib/quantity.ts';
	import type { RecipeInput } from '#lib/recipes.ts';
	import { createIndex } from '#lib/search.ts';
	import type { ImportLine, ImportView } from '#lib/types.ts';
	import type { PageProps } from './$types';

	type Row = ImportLine & { key: number; removed: boolean; qtyText: string; qtyInvalid: boolean };

	let { data }: PageProps = $props();
	let text = $state('');
	let busy = $state(false);
	let view = $state<ImportView | null>(null);
	let name = $state('');
	let rows = $state<Row[]>([]);
	let editing = $state<number | null>(null);
	let search = $state('');
	let tried = $state(false);

	const index = $derived(createIndex(data.catalog));
	const results = $derived(search.trim() ? index.search(search, 5) : []);
	const active = $derived(rows.filter((r) => !r.removed));
	const unresolved = $derived(active.filter((r) => !r.item).length);
	const remembered = $derived(
		[
			...new Set(
				active
					.filter((r) => r.item && r.english.toLowerCase() !== r.item.name.toLowerCase())
					.map((r) => `“${r.english}”`)
			)
		].slice(0, 3)
	);

	async function convert(event: SubmitEvent) {
		event.preventDefault();
		if (!text.trim()) return;
		busy = true;
		const res = await fetch('/api/recipes/import', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ text })
		}).catch(() => null);
		busy = false;
		if (!res?.ok) return toasts.show(nl.common.failed);
		view = (await res.json()) as ImportView;
		name = view.name;
		rows = view.lines.map((l, key) => ({
			...l,
			key,
			removed: false,
			qtyText: qtyToText(l.qty),
			qtyInvalid: false
		}));
	}

	function choose(row: Row, item: { id: number; name: string } | { name: string }) {
		row.item = item;
		row.status = 'id' in item ? 'known' : 'new';
		editing = null;
		search = '';
	}

	function setQty(row: Row) {
		const qty = parseQtyText(row.qtyText);
		row.qtyInvalid = qty === null;
		if (qty) {
			row.qty = qty;
			row.approximate = false;
		}
	}

	async function save() {
		tried = true;
		if (!view || unresolved || !name.trim() || active.some((r) => r.qtyInvalid)) return;
		busy = true;
		const input: RecipeInput = {
			name: name.trim(),
			servings: null,
			instructions: view.instructions || null,
			originalText: view.originalText,
			ingredients: active.map((r) => ({
				item: 'id' in r.item! ? { id: r.item.id } : { name: r.item!.name },
				qty: $state.snapshot(r.qty),
				optional: r.optional
			})),
			imports: active.map((r, index) => ({ index, source: r.source, english: r.english }))
		};
		const res = await fetch('/api/recipes', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(input)
		}).catch(() => null);
		busy = false;
		if (!res?.ok) return toasts.show(nl.common.failed);
		const { id } = (await res.json()) as { id: number };
		toasts.show(nl.import.saved(input.name));
		await goto(resolve('/recipes/[id]', { id: String(id) }));
	}
</script>

<svelte:head><title>{view ? nl.import.reviewTitle : nl.import.title}</title></svelte:head>

<main>
	<a href={resolve('/(tabs)/recipes')} class="back">{nl.import.back}</a>

	{#if !view}
		<h1>{nl.import.title}</h1>
		<p class="sub">{nl.import.intro}</p>
		<form onsubmit={convert}>
			<label>
				<span class="visually-hidden">{nl.import.textLabel}</span>
				<textarea bind:value={text} rows="14" placeholder={nl.import.textLabel}></textarea>
			</label>
			<button class="primary" disabled={busy || !text.trim()}>
				{busy ? nl.import.converting : nl.import.convert}
			</button>
		</form>
	{:else}
		<header>
			<h1>{nl.import.reviewTitle}</h1>
			<p class="sub">{view.usedLlm ? nl.import.reviewSubLlm : nl.import.reviewSub}</p>
		</header>

		<label class="field">
			<span>{nl.import.name}</span>
			<input bind:value={name} maxlength="80" aria-invalid={tried && !name.trim()} />
		</label>

		{#if !rows.length}
			<p class="sub">{nl.import.nothing}</p>
		{:else}
			<section>
				<div class="head">
					<h2>{nl.import.ingredients}</h2>
					<span>{nl.import.tapToChange}</span>
				</div>
				<ul class="box">
					{#each rows as row (row.key)}
						{#if !row.removed}
							<li class:ask={!row.item}>
								<button
									type="button"
									class="line"
									aria-expanded={editing === row.key}
									aria-label={nl.import.edit(row.source)}
									onclick={() => ((editing = editing === row.key ? null : row.key), (search = ''))}
								>
									<span class="src">{row.source}</span>
									<span class="to">
										<span>{row.item ? row.item.name : nl.import.whichOne}</span>
										{#if row.qty.length}
											<b>
												{row.approximate
													? nl.import.approx(formatQty(row.qty))
													: formatQty(row.qty)}
											</b>
										{/if}
										<span class="st {row.status}">{nl.import.status[row.status]}</span>
									</span>
								</button>
								{#if row.status === 'choose' && row.choices && !row.item}
									<div class="picks">
										{#each row.choices as c, i (i)}
											<button type="button" class="pick" onclick={() => choose(row, c)}>
												{'id' in c ? c.name : nl.import.newSuffix(c.name)}
											</button>
										{/each}
									</div>
								{/if}
								{#if editing === row.key}
									<div class="editor">
										<label class="field small">
											<span>{nl.import.product}</span>
											<input
												bind:value={search}
												placeholder={row.item?.name ?? ''}
												autocomplete="off"
											/>
										</label>
										{#if search.trim()}
											<div class="picks">
												{#each results as r (r.item.id)}
													<button
														type="button"
														class="pick"
														onclick={() => choose(row, { id: r.item.id, name: r.item.name })}
													>
														{r.item.name}
													</button>
												{/each}
												{#if !index.exact(search)}
													<button
														type="button"
														class="pick"
														onclick={() => choose(row, { name: search.trim() })}
													>
														{nl.import.newSuffix(search.trim())}
													</button>
												{/if}
											</div>
										{/if}
										<label class="field small">
											<span>{nl.import.amount}</span>
											<input
												bind:value={row.qtyText}
												onchange={() => setQty(row)}
												aria-invalid={row.qtyInvalid}
											/>
										</label>
										<button
											type="button"
											class="remove"
											onclick={() => ((row.removed = true), (editing = null))}
										>
											{nl.import.remove}
										</button>
									</div>
								{/if}
							</li>
						{/if}
					{/each}
				</ul>
				{#if remembered.length}
					<p class="note">{nl.import.remembered(remembered.join(', '))}</p>
				{/if}
			</section>
		{/if}

		<div class="actions">
			{#if tried && unresolved}<p class="error" role="alert">{nl.import.chooseFirst}</p>{/if}
			<button type="button" class="primary" disabled={busy || !active.length} onclick={save}>
				{nl.import.save(active.length)}
			</button>
			<p class="note center">{nl.import.saveHint}</p>
		</div>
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

	.back {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		align-self: flex-start;
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
	}

	.sub {
		margin: 2px 0 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	textarea {
		width: 100%;
		padding: 12px 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 15px;
		line-height: 1.4;
		resize: vertical;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
	}

	.field input {
		height: 46px;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		font-weight: 500;
	}

	.field.small input {
		height: 44px;
		font-weight: 400;
	}

	[aria-invalid='true'] {
		border-color: var(--c-warn) !important;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.head {
		display: flex;
		justify-content: space-between;
		font-size: 13px;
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

	li {
		border-bottom: 1px solid var(--c-border);
	}

	li:last-child {
		border-bottom: 0;
	}

	li.ask {
		background: var(--c-warn-soft);
	}

	.line {
		display: flex;
		flex-direction: column;
		gap: 3px;
		width: 100%;
		padding: 9px 14px;
		border: 0;
		background: none;
		text-align: left;
		cursor: pointer;
	}

	.src {
		font-size: 12px;
		font-style: italic;
		color: var(--c-muted);
	}

	.to {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 15px;
	}

	.to b {
		font-weight: 600;
	}

	.st {
		margin-left: auto;
		padding: 3px 7px;
		border-radius: 6px;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.st.known {
		background: var(--c-primary-tint-strong);
		color: var(--c-primary-dark);
	}

	.st.new {
		background: var(--c-info-tint);
		color: var(--c-info);
	}

	.st.choose {
		background: var(--c-warn-tint);
		color: var(--c-warn);
	}

	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 0 14px 10px;
	}

	.editor .picks {
		padding: 0;
	}

	.pick {
		min-height: 40px;
		padding: 0 12px;
		border-radius: 20px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.editor {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 0 14px 12px;
	}

	.remove {
		align-self: flex-start;
		min-height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		color: var(--c-warn);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.note {
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.center {
		text-align: center;
	}

	.error {
		margin: 0;
		font-size: 13px;
		color: var(--c-warn);
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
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
		opacity: 0.6;
	}
</style>

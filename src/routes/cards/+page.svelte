<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Barcode from '#lib/components/Barcode.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { parseCardInput, type CardFormat } from '#lib/cards.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** coming from "Klaar met winkelen": how many products were bought */
	const finished = $derived(page.url.searchParams.get('klaar'));
	let editing = $state(false);
	let form = $state<{ id?: number; name: string; code: string; format: CardFormat } | null>(null);
	let invalid = $state(false);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!form) return;
		const input = parseCardInput($state.snapshot(form));
		if (typeof input === 'string') {
			invalid = true;
			return;
		}
		const res = await fetch('/api/cards', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(input)
		}).catch(() => null);
		if (!res?.ok) return toasts.show(nl.common.failed);
		form = null;
		await invalidate('app:cards');
	}

	async function remove(id: number, name: string) {
		if (!confirm(nl.cards.confirmRemove(name))) return;
		const res = await fetch(`/api/cards/${id}`, { method: 'DELETE' }).catch(() => null);
		if (!res?.ok) return toasts.show(nl.common.failed);
		await invalidate('app:cards');
	}
</script>

<svelte:head><title>{nl.cards.title}</title></svelte:head>

<main>
	<div class="top">
		<a href={resolve('/(tabs)')} class="back">{nl.cards.back}</a>
		{#if data.cards.length}
			<button type="button" class="link" onclick={() => ((editing = !editing), (form = null))}>
				{editing ? nl.cards.done : nl.cards.edit}
			</button>
		{/if}
	</div>

	{#if finished !== null}
		<div class="finished" role="status">
			<h1>{nl.cards.finished}</h1>
			<p>{nl.cards.finishedText(Number(finished) || 0)}</p>
		</div>
	{:else}
		<h1>{nl.cards.title}</h1>
	{/if}

	{#if !data.cards.length && !form}
		<p class="muted">{nl.cards.empty}</p>
	{/if}

	{#each data.cards as card (card.id)}
		<section class="card">
			<div class="card-head">
				<h2>{card.name}</h2>
				{#if editing}
					<span class="actions">
						<button type="button" class="link" onclick={() => (form = { ...card })}>
							{nl.cards.edit}
						</button>
						<button
							type="button"
							class="link danger"
							aria-label={nl.cards.remove(card.name)}
							onclick={() => remove(card.id, card.name)}
						>
							×
						</button>
					</span>
				{/if}
			</div>
			<Barcode code={card.code} format={card.format} label={card.name} />
			{#if card.format !== 'qr'}<p class="code">{card.code}</p>{/if}
		</section>
	{/each}

	{#if form}
		<form class="form" onsubmit={save}>
			<label>
				{nl.cards.name}
				<input
					bind:value={form.name}
					placeholder={nl.cards.namePlaceholder}
					maxlength="60"
					required
				/>
			</label>
			<label>
				{nl.cards.code}
				<input
					bind:value={form.code}
					oninput={() => (invalid = false)}
					inputmode={form.format === 'qr' ? 'text' : 'numeric'}
					autocomplete="off"
					required
					aria-invalid={invalid}
				/>
			</label>
			<fieldset>
				<legend>{nl.cards.format}</legend>
				{#each ['code128', 'ean13', 'qr'] as const as f (f)}
					<label class="radio">
						<input type="radio" name="format" value={f} bind:group={form.format} />
						{nl.cards.formats[f]}
					</label>
				{/each}
			</fieldset>
			{#if invalid}<p class="error" role="alert">{nl.cards.invalid}</p>{/if}
			<button class="primary">{nl.cards.save}</button>
		</form>
	{:else}
		<button
			type="button"
			class="add"
			onclick={() => (form = { name: '', code: '', format: 'code128' })}
		>
			{nl.cards.add}
		</button>
	{/if}

	{#if finished !== null}
		<a class="primary" href={resolve('/(tabs)')}>{nl.cards.toList}</a>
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
		gap: 16px;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.back,
	.link {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
		cursor: pointer;
	}

	.danger {
		color: var(--c-warn);
		font-size: 20px;
		min-width: var(--touch);
		justify-content: center;
	}

	.finished p {
		margin: 4px 0 0;
		color: var(--c-muted);
	}

	.muted {
		margin: 0;
		color: var(--c-muted);
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px;
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		border: 1px solid var(--c-border);
	}

	.card-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.card h2 {
		font-family: var(--font-body);
		font-size: 16px;
		font-weight: 600;
	}

	.code {
		margin: 0;
		text-align: center;
		font-size: 15px;
		letter-spacing: 0.12em;
		font-variant-numeric: tabular-nums;
	}

	.form {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.form label {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
	}

	.form input:not([type='radio']) {
		height: 48px;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		font-weight: 400;
	}

	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	legend {
		margin-bottom: 4px;
		font-size: 13px;
		font-weight: 600;
	}

	.form .radio {
		flex-direction: row;
		align-items: center;
		min-height: var(--touch);
		font-weight: 400;
		font-size: 15px;
	}

	.radio input {
		width: 20px;
		height: 20px;
		accent-color: var(--c-primary);
	}

	.error {
		margin: 0;
		color: var(--c-warn);
		font-size: 13px;
	}

	.add {
		align-self: flex-start;
		min-height: var(--touch);
		padding: 0 14px;
		border: 1px dashed var(--c-control);
		border-radius: var(--radius);
		background: none;
		color: var(--c-primary-dark);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.primary {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.primary:hover {
		color: var(--c-on-fill);
	}
</style>

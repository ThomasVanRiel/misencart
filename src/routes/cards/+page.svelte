<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { href } from '#lib/href.ts';
	import { page } from '$app/state';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Barcode from '#lib/components/Barcode.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { parseCardInput, type CardFormat } from '#lib/cards.ts';
	import { t } from '#lib/i18n/index.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import { shopName, shopOptions } from '#lib/shops.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** coming from "Klaar met winkelen": how many products were bought */
	const finished = $derived(page.url.searchParams.get('klaar'));
	let editing = $state(false);
	let form = $state<{
		id?: number;
		name: string;
		code: string;
		format: CardFormat;
		shopId: number | null;
	} | null>(null);
	let invalid = $state(false);

	/** shops a card can belong to: the named ones */
	const named = $derived(data.shops.filter((s) => s.name !== null));
	const trip = $derived(data.trip);
	/** the trip's shop, moved here before the server confirms */
	let movedTo = $state<number | null>(null);
	const tripShop = $derived(movedTo ?? trip?.shopId ?? null);
	const tripShops = $derived(trip ? shopOptions(data.shops, trip.listId) : []);
	/** "Was je in …?": the shop the trip's order fits much better, until answered */
	let asked = $state(false);
	const suggested = $derived.by(() => {
		const id = Number(page.url.searchParams.get('winkel'));
		return asked ? undefined : tripShops.find((s) => s.id === id && s.id !== tripShop);
	});
	/** cards of another shop than the trip's stay folded until shown */
	let shown = $state<number[]>([]);
	const folded = (card: { id: number; shopId: number | null }) =>
		!!trip &&
		card.shopId !== null &&
		card.shopId !== tripShop &&
		tripShops.some((s) => s.id === card.shopId) &&
		!shown.includes(card.id);

	/** The trip happened in this shop after all: its walking order is relearned. */
	function moveTrip(shopId: number, undo = true) {
		if (!trip || shopId === tripShop) return;
		const previous = tripShop;
		movedTo = shopId;
		void sync
			.send({ id: newMutationId(), type: 'set_trip_shop', tripId: trip.id, shopId })
			.then((r) => {
				if (r.some((x) => !x.ok)) {
					movedTo = previous;
					toasts.show(t.common.failed);
				}
			});
		const name = shopName(data.shops.find((s) => s.id === shopId));
		toasts.show(
			t.cards.movedTo(name),
			undo && previous !== null
				? { label: t.shop.undo, undo: true, run: () => moveTrip(previous, false) }
				: undefined
		);
	}

	function show(card: { id: number; shopId: number | null }) {
		shown = [...shown, card.id];
		asked = true;
		if (card.shopId) moveTrip(card.shopId);
	}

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
		if (!res?.ok) return toasts.show(t.common.failed);
		form = null;
		await invalidate('app:cards');
	}

	async function remove(id: number, name: string) {
		if (!confirm(t.cards.confirmRemove(name))) return;
		const res = await fetch(`/api/cards/${id}`, { method: 'DELETE' }).catch(() => null);
		if (!res?.ok) return toasts.show(t.common.failed);
		await invalidate('app:cards');
	}
</script>

<svelte:head><title>{t.cards.title}</title></svelte:head>

<main>
	<div class="top">
		<a href={href('/(tabs)')} class="back">{t.cards.back}</a>
		{#if data.cards.length}
			<button type="button" class="link" onclick={() => ((editing = !editing), (form = null))}>
				{editing ? t.cards.done : t.cards.edit}
			</button>
		{/if}
	</div>

	{#if finished !== null}
		<div class="finished" role="status">
			<h1>{t.cards.finished}</h1>
			<p>{t.cards.finishedText(Number(finished) || 0)}</p>
		</div>
	{:else}
		<h1>{t.cards.title}</h1>
	{/if}

	{#if suggested}
		<div class="ask" role="status">
			<p><b>{t.cards.wasIn(shopName(suggested))}</b> {t.cards.wasInText}</p>
			<div class="ask-actions">
				<button
					type="button"
					class="secondary"
					onclick={() => ((asked = true), moveTrip(suggested.id))}
				>
					{t.cards.wasInYes}
				</button>
				<button type="button" class="link" onclick={() => (asked = true)}>{t.cards.wasInNo}</button>
			</div>
		</div>
	{/if}

	{#if !data.cards.length && !form}
		<p class="muted">{t.cards.empty}</p>
	{/if}

	{#each data.cards as card (card.id)}
		{#if folded(card) && !editing}
			<button type="button" class="fold" onclick={() => show(card)}>
				{t.cards.show(card.name)}
			</button>
		{:else}
			<section class="card">
				<div class="card-head">
					<h2>{card.name}</h2>
					{#if editing}
						<span class="actions">
							<button type="button" class="link" onclick={() => (form = { ...card })}>
								{t.cards.edit}
							</button>
							<button
								type="button"
								class="link danger"
								aria-label={t.cards.remove(card.name)}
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
		{/if}
	{/each}

	{#if form}
		<form class="form" onsubmit={save}>
			<label>
				{t.cards.name}
				<input
					bind:value={form.name}
					placeholder={t.cards.namePlaceholder}
					maxlength="60"
					required
				/>
			</label>
			<label>
				{t.cards.code}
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
				<legend>{t.cards.format}</legend>
				{#each ['code128', 'ean13', 'qr'] as const as f (f)}
					<label class="radio">
						<input type="radio" name="format" value={f} bind:group={form.format} />
						{t.cards.formats[f]}
					</label>
				{/each}
			</fieldset>
			{#if named.length}
				<fieldset>
					<legend>{t.cards.shop}</legend>
					<label class="radio">
						<input type="radio" name="shop" value={null} bind:group={form.shopId} />
						{t.cards.noShop}
					</label>
					{#each named as shop (shop.id)}
						<label class="radio">
							<input type="radio" name="shop" value={shop.id} bind:group={form.shopId} />
							{shop.name}
						</label>
					{/each}
				</fieldset>
			{/if}
			{#if invalid}<p class="error" role="alert">{t.cards.invalid}</p>{/if}
			<button class="primary">{t.cards.save}</button>
		</form>
	{:else}
		<button
			type="button"
			class="add"
			onclick={() =>
				(form = {
					name: '',
					code: '',
					format: 'code128',
					shopId: trip && named.some((s) => s.id === tripShop) ? tripShop : null
				})}
		>
			{t.cards.add}
		</button>
	{/if}

	{#if finished !== null}
		<a class="primary" href={href('/(tabs)')}>{t.cards.toList}</a>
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

	.ask {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 14px 16px;
		border-radius: var(--radius-lg);
		border: 1px solid var(--c-primary);
		background: var(--c-surface);
	}

	.ask p {
		margin: 0;
		font-size: 14px;
	}

	.ask-actions {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.secondary {
		min-height: var(--touch);
		padding: 0 18px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	.fold {
		min-height: 52px;
		padding: 0 16px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		font-size: 15px;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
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

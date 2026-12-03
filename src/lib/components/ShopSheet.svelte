<!--
	Which shop a list is in (shop mode): pick one, add one ("Andere winkel"), or rename one.
	Each shop has its own walking order. The first time, the shop being left can get a name too.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { t } from '#lib/i18n/index.ts';
	import { normalizeName } from '#lib/normalize.ts';
	import { shopName } from '#lib/shops.ts';
	import type { ShopSummary } from '#lib/types.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		/** the shops this list offers */
		shops: ShopSummary[];
		currentId: number | null;
		/** a name for the current shop, when it has none (from a single loyalty card) */
		suggestedName?: string;
		onclose: () => void;
		onpick: (shopId: number) => void;
		/** every named shop of the family, also those not offered here: names must be unique */
		taken: string[];
		oncreate: (name: string, currentName: string | undefined) => void;
		onrename: (shopId: number, name: string) => void;
	}

	let { open, shops, currentId, suggestedName, taken, onclose, onpick, oncreate, onrename }: Props =
		$props();

	/** list: pick a shop; new: "Andere winkel"; a number: renaming that shop */
	let mode = $state<'list' | 'new' | number>('list');
	let name = $state('');
	let currentName = $state('');
	let clash = $state(false);

	const current = $derived(shops.find((s) => s.id === currentId));
	/** naming the shop being left only makes sense while it has no name */
	const askCurrent = $derived(mode === 'new' && !!current && current.name === null);

	// Start over whenever the sheet opens; with one shop there is nothing to pick, so go
	// straight to adding one.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			mode = shops.length > 1 ? 'list' : 'new';
			name = '';
			currentName = suggestedName ?? '';
			clash = false;
		});
	});

	function startRename(shop: ShopSummary) {
		mode = shop.id;
		name = shop.name ?? '';
		clash = false;
	}

	const isTaken = (value: string, except?: string | null) =>
		normalizeName(value) !== normalizeName(except ?? '') &&
		taken.some((n) => normalizeName(n) === normalizeName(value));

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return;
		if (mode === 'new') {
			// an existing name simply means going back to that shop
			const keep =
				askCurrent && currentName.trim() && !isTaken(currentName) ? currentName : undefined;
			oncreate(name, keep);
			onclose();
		} else {
			const shop = shops.find((s) => s.id === mode);
			if (isTaken(name, shop?.name)) {
				clash = true;
				return;
			}
			onrename(mode as number, name);
			mode = 'list';
		}
	}
</script>

<Sheet {open} {onclose} labelledby="shop-sheet-title" size="compact">
	<div class="content">
		<header>
			<h1 id="shop-sheet-title">
				{mode === 'list'
					? t.shop.shopsTitle
					: mode === 'new'
						? t.shop.newShopTitle
						: t.shop.renameShopTitle}
			</h1>
			<button type="button" class="link" onclick={onclose}>{t.sheet.close}</button>
		</header>

		{#if mode === 'list'}
			<ul>
				{#each shops as shop (shop.id)}
					<li>
						<button
							type="button"
							class="pick"
							aria-pressed={shop.id === currentId}
							onclick={() => onpick(shop.id)}
						>
							{#if shop.id === currentId}<span class="check" aria-hidden="true">✓</span>{/if}
							{shopName(shop)}
						</button>
						<button
							type="button"
							class="edit"
							aria-label={t.shop.renameShop(shopName(shop))}
							onclick={() => startRename(shop)}
						>
							<svg
								width="18"
								height="18"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
							</svg>
						</button>
					</li>
				{/each}
			</ul>
			<button type="button" class="secondary" onclick={() => ((mode = 'new'), (name = ''))}>
				{t.shop.addShop}
			</button>
			<p class="hint">{t.shop.shopsHint}</p>
		{:else}
			<form onsubmit={submit}>
				<label class="field">
					<span class="label">{mode === 'new' ? t.shop.newShopName : t.shop.shopName}</span>
					<input
						bind:value={name}
						oninput={() => (clash = false)}
						placeholder={mode === 'new' ? t.shop.newShopPlaceholder : ''}
						maxlength="40"
						autocomplete="off"
						required
						aria-invalid={clash}
						aria-describedby={clash ? 'shop-name-error' : undefined}
					/>
					{#if clash}
						<span id="shop-name-error" class="hint error" role="alert">{t.shop.shopNameTaken}</span>
					{/if}
				</label>
				{#if askCurrent}
					<label class="field">
						<span class="label">{t.shop.currentShopName}</span>
						<input
							bind:value={currentName}
							placeholder={t.shop.currentShopPlaceholder}
							maxlength="40"
							autocomplete="off"
						/>
					</label>
				{/if}
				<button type="submit" class="primary">{t.shop.shopSave}</button>
				{#if shops.length > 1}
					<button type="button" class="link" onclick={() => (mode = 'list')}>
						{t.shop.shopsTitle}
					</button>
				{/if}
			</form>
		{/if}
	</div>
</Sheet>

<style>
	.content,
	form {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.content {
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

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		overflow: hidden;
	}

	li {
		display: flex;
		align-items: center;
	}

	li + li {
		border-top: 1px solid var(--c-border);
	}

	.pick {
		flex: 1;
		min-height: 52px;
		padding: 0 16px;
		border: 0;
		background: none;
		font-size: 16px;
		text-align: left;
		cursor: pointer;
	}

	.pick[aria-pressed='true'] {
		color: var(--c-primary-dark);
		font-weight: 600;
	}

	.check {
		margin-right: 6px;
	}

	.edit {
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
		margin-right: 4px;
		border: 0;
		background: none;
		color: var(--c-muted);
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
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.hint.error {
		color: var(--c-warn);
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
</style>

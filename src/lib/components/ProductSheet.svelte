<!-- One product in "Producten opruimen": rename, category, other names, merge, walking order, remove. -->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { createIndex } from '#lib/search.ts';
	import type { CategoryView, ProductInfo } from '#lib/types.ts';
	import CategoryPicker from './CategoryPicker.svelte';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		product: ProductInfo | undefined;
		all: ProductInfo[];
		/** per list: name and this product's place (null = no place yet) */
		places: { listId: number; list: string; place: number | null; total: number }[];
		onclose: () => void;
		onrename: (name: string) => void;
		onaddalias: (alias: string) => void;
		onremovealias: (aliasId: number) => void;
		onmerge: (intoId: number) => void;
		onnudge: (listId: number, direction: -1 | 1) => void;
		onremove: () => void;
		categories: CategoryView[];
		onpickcategory: (categoryId: number | null) => void;
		oncreatecategory: (name: string) => void;
	}

	let {
		open,
		product,
		all,
		places,
		onclose,
		onrename,
		onaddalias,
		onremovealias,
		onmerge,
		onnudge,
		onremove,
		categories,
		onpickcategory,
		oncreatecategory
	}: Props = $props();

	let name = $state('');
	let alias = $state('');
	let target = $state('');
	$effect(() => {
		if (open && product) {
			name = product.name;
			alias = '';
			target = '';
		}
	});

	const others = $derived(
		createIndex(
			all
				.filter((p) => p.id !== product?.id)
				.map((p) => ({
					...p,
					aliases: p.aliases.map((a) => a.alias),
					freq: p.uses,
					lastAddedAt: null
				}))
		)
	);
	const targets = $derived(target.trim() ? others.search(target, 5) : []);
	const blocked = $derived(!!product && (product.onList || product.recipes > 0));
</script>

<Sheet {open} {onclose} labelledby="product-sheet-title">
	{#if product}
		<div class="content">
			<header>
				<h1 id="product-sheet-title">{product.name}</h1>
				<button type="button" class="link" onclick={onclose}>{t.sheet.close}</button>
			</header>

			<form
				class="inline"
				onsubmit={(e) => {
					e.preventDefault();
					if (name.trim() && name.trim() !== product.name) onrename(name.trim());
				}}
			>
				<label class="field">
					<span>{t.products.name}</span>
					<input bind:value={name} maxlength="80" required />
				</label>
				<button class="small">{t.products.save}</button>
			</form>

			<CategoryPicker
				{categories}
				value={product.categoryId}
				onpick={(id: number | null) => id !== product.categoryId && onpickcategory(id)}
				oncreate={oncreatecategory}
			/>

			<section>
				<h2>{t.products.aliases}</h2>
				<p class="hint">{t.products.aliasesHint}</p>
				{#if product.aliases.length}
					<div class="chips">
						{#each product.aliases as a (a.id)}
							<span class="chip">
								{a.alias}
								<button
									type="button"
									aria-label={t.products.removeAlias(a.alias)}
									onclick={() => onremovealias(a.id)}
								>
									×
								</button>
							</span>
						{/each}
					</div>
				{/if}
				<form
					class="inline"
					onsubmit={(e) => {
						e.preventDefault();
						if (alias.trim()) {
							onaddalias(alias.trim());
							alias = '';
						}
					}}
				>
					<label class="field">
						<span class="visually-hidden">{t.products.addAlias}</span>
						<input
							bind:value={alias}
							placeholder={t.products.addAlias}
							maxlength="80"
							autocomplete="off"
						/>
					</label>
					<button class="small">{t.products.add}</button>
				</form>
			</section>

			<section>
				<h2>{t.products.sameAs}</h2>
				<p class="hint">{t.products.sameAsHint}</p>
				<label class="field">
					<span class="visually-hidden">{t.products.sameAs}</span>
					<input bind:value={target} placeholder={t.products.search} autocomplete="off" />
				</label>
				{#if targets.length}
					<div class="chips">
						{#each targets as hit (hit.item.id)}
							<button
								type="button"
								class="pick"
								onclick={() =>
									confirm(t.products.confirmMerge(product.name, hit.item.name)) &&
									onmerge(hit.item.id)}
							>
								{hit.item.name}
							</button>
						{/each}
					</div>
				{/if}
			</section>

			{#if places.length}
				<section>
					<h2>{t.products.order}</h2>
					{#each places as p (p.listId)}
						<div class="place">
							<span>
								{p.place ? t.products.place(p.list, p.place, p.total) : t.products.noPlace(p.list)}
							</span>
							{#if p.place}
								<button
									type="button"
									class="small"
									aria-label={`${t.products.earlier} (${p.list})`}
									disabled={p.place <= 1}
									onclick={() => onnudge(p.listId, -1)}
								>
									↑
								</button>
								<button
									type="button"
									class="small"
									aria-label={`${t.products.later} (${p.list})`}
									disabled={p.place >= p.total}
									onclick={() => onnudge(p.listId, 1)}
								>
									↓
								</button>
							{/if}
						</div>
					{/each}
				</section>
			{/if}

			<button
				type="button"
				class="remove"
				disabled={blocked}
				onclick={() => confirm(t.products.confirmRemove(product.name)) && onremove()}
			>
				{t.products.remove}
			</button>
			{#if blocked}<p class="hint center">{t.products.removeBlocked}</p>{/if}
		</div>
	{/if}
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 12px var(--gutter) 24px;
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

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
	}

	.hint {
		margin: -4px 0 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.center {
		text-align: center;
	}

	.inline {
		display: flex;
		align-items: flex-end;
		gap: 8px;
	}

	.field {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
	}

	.field input {
		height: var(--touch);
		padding: 0 12px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		font-weight: 400;
	}

	.small {
		min-width: var(--touch);
		min-height: var(--touch);
		padding: 0 12px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.small:disabled {
		opacity: 0.4;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		height: 36px;
		padding: 0 4px 0 12px;
		border-radius: 18px;
		background: var(--c-border);
		font-size: 14px;
	}

	.chip button {
		width: 32px;
		height: 32px;
		border: 0;
		background: none;
		font-size: 18px;
		color: var(--c-muted);
		cursor: pointer;
	}

	.pick {
		min-height: 40px;
		padding: 0 12px;
		border-radius: 20px;
		border: 1px solid var(--c-primary);
		background: var(--c-surface);
		color: var(--c-primary-dark);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.place {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}

	.place span {
		flex: 1;
	}

	.remove {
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

	.remove:disabled {
		color: var(--c-muted);
		cursor: default;
	}
</style>

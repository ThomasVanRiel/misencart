<script lang="ts">
	import { onMount } from 'svelte';
	import { pushState } from '$app/navigation';
	import { href } from '#lib/href.ts';
	import { page } from '$app/state';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import CategoryBadge from '#lib/components/CategoryBadge.svelte';
	import ProductSheet from '#lib/components/ProductSheet.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { newMutationId, type Mutation } from '#lib/mutations.ts';
	import { normalizeName } from '#lib/normalize.ts';
	import { createIndex, editDistance } from '#lib/search.ts';
	import type { PageProps } from './$types';

	type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

	let { data }: PageProps = $props();
	let query = $state('');
	const categories = $derived(new Map(data.categories.map((c) => [c.id, c])));

	const index = $derived(
		createIndex(
			data.products.map((p) => ({
				...p,
				aliases: p.aliases.map((a) => a.alias),
				freq: p.uses,
				lastAddedAt: null
			}))
		)
	);
	const shown = $derived(
		query.trim()
			? index.search(query, 50).map((r) => data.products.find((p) => p.id === r.item.id)!)
			: data.products
	);
	const inSheet = $derived(
		page.state.sheet === 'product'
			? data.products.find((p) => p.id === page.state.itemId)
			: undefined
	);

	// "Mogelijk dubbel": nearly identical names (typos, singular/plural), dismissible per device
	const DISMISSED_KEY = 'misencart.notDuplicate';
	let dismissed = $state<string[]>([]);
	onMount(() => {
		try {
			dismissed = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]') as string[];
		} catch {
			dismissed = [];
		}
	});
	const pairKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;
	const duplicates = $derived.by(() => {
		const norm = data.products.map((p) => ({ p, n: normalizeName(p.name) }));
		const pairs: { keep: (typeof data.products)[number]; drop: (typeof data.products)[number] }[] =
			[];
		for (let i = 0; i < norm.length; i++) {
			for (let j = i + 1; j < norm.length; j++) {
				const [a, b] = [norm[i], norm[j]];
				if (Math.min(a.n.length, b.n.length) < 4 || dismissed.includes(pairKey(a.p.id, b.p.id)))
					continue;
				const limit = Math.max(a.n.length, b.n.length) >= 7 ? 2 : 1;
				const plural = (x: string, y: string) => y.startsWith(x) && y.length - x.length <= 2;
				// a different first letter is another word, not a typo ("tomatoes", "potatoes")
				const typo = a.n[0] === b.n[0] && editDistance(a.n, b.n, limit) <= limit;
				if (typo || plural(a.n, b.n) || plural(b.n, a.n)) {
					const [keep, drop] = a.p.uses >= b.p.uses ? [a.p, b.p] : [b.p, a.p];
					pairs.push({ keep, drop });
				}
			}
		}
		return pairs.slice(0, 6);
	});

	function dismiss(a: number, b: number) {
		dismissed = [...dismissed, pairKey(a, b)];
		try {
			localStorage.setItem(DISMISSED_KEY, JSON.stringify(dismissed));
		} catch {
			// private mode: just for this visit
		}
	}

	async function send(m: DistributiveOmit<Mutation, 'id'>, done?: string) {
		const [result] = await sync.send({ ...m, id: newMutationId() });
		if (!result?.ok) {
			toasts.show(result && /taken/.test(result.error) ? t.products.taken : t.common.failed);
			return false;
		}
		if (done) toasts.show(done);
		return true;
	}

	function meta(p: (typeof data.products)[number]): string {
		return [
			p.uses ? t.products.meta.uses(p.uses) : '',
			p.aliases.length ? t.products.meta.aliases(p.aliases.length) : '',
			p.recipes ? t.products.meta.recipes(p.recipes) : '',
			p.onList ? t.products.meta.onList : ''
		]
			.filter(Boolean)
			.join(' · ');
	}

	const places = $derived(
		inSheet
			? data.lists.map((l) => {
					const order = data.order[l.id] ?? [];
					const i = order.indexOf(inSheet.id);
					return {
						listId: l.id,
						list: t.list.kind[l.kind],
						place: i >= 0 ? i + 1 : null,
						total: order.length
					};
				})
			: []
	);
</script>

<svelte:head><title>{t.products.title}</title></svelte:head>

<main>
	<!-- reached from Instellingen, or from the top bar on a large screen -->
	<BackLink href={href('/settings')} parents={['/settings', '(tabs)']} label={t.products.back} />
	<h1>{t.products.title}</h1>
	<p class="muted">{t.products.intro}</p>

	{#if duplicates.length && !query.trim()}
		<section>
			<h2>{t.products.duplicates}</h2>
			<p class="hint">{t.products.duplicatesHint}</p>
			<ul class="box">
				{#each duplicates as d (pairKey(d.keep.id, d.drop.id))}
					<li class="dup">
						<span class="t"><b>{d.keep.name}</b> ↔ {d.drop.name}</span>
						<button
							type="button"
							class="small primary"
							aria-label={t.products.mergeLabel(d.drop.name, d.keep.name)}
							onclick={() =>
								send(
									{ type: 'merge_items', fromId: d.drop.id, intoId: d.keep.id },
									t.products.merged(d.drop.name, d.keep.name)
								)}
						>
							{t.products.merge}
						</button>
						<button type="button" class="small" onclick={() => dismiss(d.keep.id, d.drop.id)}>
							{t.products.notDuplicate}
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<label class="search">
		<span class="visually-hidden">{t.products.search}</span>
		<input type="search" bind:value={query} placeholder={t.products.search} autocomplete="off" />
	</label>

	<ul class="box">
		{#each shown as p (p.id)}
			<li>
				<button
					type="button"
					class="row"
					aria-label={t.products.open(p.name)}
					onclick={() => void pushState('', { sheet: 'product', itemId: p.id })}
				>
					<span class="t">
						{p.name}{#if meta(p)}<span class="s">{meta(p)}</span>{/if}
					</span>
					{#if p.categoryId !== null && categories.has(p.categoryId)}
						<CategoryBadge category={categories.get(p.categoryId)!} />
					{/if}
					<span class="go" aria-hidden="true">›</span>
				</button>
			</li>
		{/each}
	</ul>
</main>

<ProductSheet
	open={page.state.sheet === 'product' && !!inSheet}
	product={inSheet}
	all={data.products}
	{places}
	onclose={() => history.back()}
	onrename={(name: string) =>
		inSheet && void send({ type: 'rename_item', itemId: inSheet.id, name }, t.products.renamed)}
	onaddalias={(alias: string) =>
		inSheet && void send({ type: 'add_alias', itemId: inSheet.id, alias })}
	onremovealias={(aliasId: number) => void send({ type: 'remove_alias', aliasId })}
	onmerge={(intoId: number) => {
		if (!inSheet) return;
		const from = inSheet;
		const into = data.products.find((p) => p.id === intoId);
		history.back();
		void send(
			{ type: 'merge_items', fromId: from.id, intoId },
			t.products.merged(from.name, into?.name ?? '')
		);
	}}
	onnudge={(listId: number, direction: -1 | 1) =>
		inSheet && void send({ type: 'nudge_order', itemId: inSheet.id, listId, direction })}
	onremove={() => {
		if (!inSheet) return;
		const removed = inSheet;
		history.back();
		void send({ type: 'archive_item', itemId: removed.id }, t.products.removed(removed.name));
	}}
	categories={data.categories}
	onpickcategory={(categoryId: number | null) =>
		inSheet && void send({ type: 'set_item_category', itemId: inSheet.id, categoryId })}
	oncreatecategory={(name: string) =>
		inSheet &&
		void send({ type: 'create_category', name, itemId: inSheet.id }, t.categories.created(name))}
/>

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

	.muted,
	.hint {
		margin: 0;
		color: var(--c-muted);
	}

	.hint {
		margin-top: -4px;
		font-size: 12px;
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

	.search input {
		width: 100%;
		height: 48px;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
	}

	.box {
		margin: 0;
		padding: 0;
		list-style: none;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	li + li {
		border-top: 1px solid var(--c-border);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 52px;
		padding: 6px 16px;
		border: 0;
		background: none;
		text-align: left;
		cursor: pointer;
	}

	.dup {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 8px 6px 16px;
	}

	.t {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 15px;
	}

	.s {
		font-size: 12px;
		color: var(--c-muted);
	}

	.go {
		color: var(--c-control);
	}

	.small {
		min-height: 40px;
		padding: 0 10px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}

	.small.primary {
		border-color: var(--c-primary);
		color: var(--c-primary-dark);
	}
</style>

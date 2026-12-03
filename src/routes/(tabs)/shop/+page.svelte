<script lang="ts">
	import { onMount } from 'svelte';
	import { goto, pushState } from '$app/navigation';
	import { href } from '#lib/href.ts';
	import { page } from '$app/state';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { ui } from '#lib/client/ui.svelte.ts';
	import { useApp } from '#lib/client/view.ts';
	import ExpiryPanel from '#lib/components/ExpiryPanel.svelte';
	import ShopRow from '#lib/components/ShopRow.svelte';
	import ShopSheet from '#lib/components/ShopSheet.svelte';
	import { shopName, shopOptions } from '#lib/shops.ts';
	import { toIsoDate } from '#lib/week.ts';
	import { t } from '#lib/i18n/index.ts';
	import { newMutationId, type NotBoughtReason } from '#lib/mutations.ts';
	import { groupByOrder } from '#lib/ordering.ts';
	import type { EntryView } from '#lib/types.ts';

	const app = useApp();
	const view = $derived(app.view());
	const list = $derived(view.lists.find((l) => l.kind === ui.activeList) ?? view.lists[0]);
	const trip = $derived(view.trips.find((t) => t.listId === list?.id));
	const entries = $derived(view.entries.filter((e) => e.listId === list?.id));
	const grouped = $derived(groupByOrder(entries));
	const total = $derived(entries.length);
	const inCart = $derived(entries.filter((e) => e.status === 'bought').length);
	const skipped = $derived(entries.filter((e) => e.status === 'not_bought').length);
	const left = $derived(total - inCart - skipped);
	const shops = $derived(list ? shopOptions(view.shops ?? [], list.id) : []);
	const shopId = $derived(trip?.shopId ?? list?.shopId ?? null);
	const shop = $derived(shops.find((s) => s.id === shopId));
	/** a name for the usual shop, offered when naming it: the family's only loyalty card */
	let cardName = $state<string | undefined>();

	function openShops() {
		void pushState('', { sheet: 'shop' });
		if (shop?.name === null && cardName === undefined) {
			void fetch('/api/cards')
				.then((r) => (r.ok ? r.json() : []))
				.then((cards: { name: string }[]) => (cardName = cards.length === 1 ? cards[0].name : ''))
				.catch(() => {});
		}
	}

	function sendShop(m: Parameters<typeof sync.send>[0]) {
		void sync.send(m).then((r) => r.some((x) => !x.ok) && toasts.show(t.common.failed));
	}
	let awake = $state(false);

	function sub(entry: EntryView): string {
		const parts = [
			entry.meals.join(', '),
			entry.addedBy.length ? t.list.addedBy(entry.addedBy) : ''
		];
		if (!entry.order.placed && grouped.unplaced.includes(entry)) parts.unshift(t.shop.new);
		return parts.filter(Boolean).join(' · ');
	}

	/** Shop actions carry the trip and the device time (they may be replayed later). */
	type ShopAction =
		| { type: 'tick' | 'untick'; entryId: number }
		| { type: 'not_bought'; entryId: number; reason: NotBoughtReason | null };

	async function send(m: ShopAction, entry: EntryView) {
		const entryId = await app.confirmedId(entry);
		if (!entryId) return;
		void sync
			.send({
				...m,
				id: newMutationId(),
				tripId: trip?.id,
				at: new Date().toISOString()
			})
			.then((results) => {
				if (results.some((r) => !r.ok)) toasts.show(t.common.failed);
			});
	}

	const today = toIsoDate(new Date());
	const isNew = (e: EntryView) => !!trip && e.createdAt > trip.startedAt;

	// Someone else put something on the list while we're in the shop: say so.
	let known: Set<number> | null = null;
	$effect(() => {
		const ids = entries.filter((e) => e.id > 0);
		if (known) {
			for (const e of ids) {
				const by = e.addedBy.find((name) => name !== page.data.me);
				if (!known.has(e.id) && isNew(e) && by) toasts.show(t.shop.addedWhileShopping(by, e.name));
			}
		}
		known = new Set(ids.map((e) => e.id));
	});
	/** entry whose date chips are open, and whether we asked (dated before) */
	let dating = $state<{ entryId: number; asked: boolean } | null>(null);

	function setExpiry(entry: EntryView, date: string | null, kind: 'use_by' | 'best_before') {
		void sync
			.send({
				id: newMutationId(),
				type: 'set_expiry',
				itemId: entry.itemId,
				entryId: entry.id > 0 ? entry.id : undefined,
				date,
				kind
			})
			.then((r) => r.some((x) => !x.ok) && toasts.show(t.common.failed));
	}

	function toggle(entry: EntryView) {
		// ticking a product you dated before: offer the date chips (ignoring them is fine)
		if (entry.status !== 'bought' && entry.datedBefore) dating = { entryId: entry.id, asked: true };
		else if (dating?.entryId === entry.id) dating = null;
		void send({ type: entry.status === 'bought' ? 'untick' : 'tick', entryId: entry.id }, entry);
	}

	function markNotBought(entry: EntryView, reason: NotBoughtReason | null) {
		void send({ type: 'not_bought', entryId: entry.id, reason }, entry);
	}

	async function finish() {
		if (!trip) return;
		const tripId = trip.id;
		const [result] = await sync.send({ id: newMutationId(), type: 'end_trip', tripId });
		if (result?.ok) {
			// straight to the loyalty cards for the checkout; "Was je in …?" asks there
			const suggest = (result.result as { suggestShop?: number }).suggestShop;
			const winkel = suggest ? `&winkel=${suggest}` : '';
			await goto(href(`/cards?klaar=${inCart}&rit=${tripId}${winkel}`));
		} else toasts.show(t.common.failed);
	}

	// Keep the screen on while shopping (where supported).
	onMount(() => {
		let lock: WakeLockSentinel | null = null;
		const acquire = async () => {
			try {
				lock = (await navigator.wakeLock?.request('screen')) ?? null;
				awake = !!lock;
				lock?.addEventListener('release', () => (awake = false));
			} catch {
				awake = false;
			}
		};
		const visible = () => {
			if (document.visibilityState === 'visible') void acquire();
		};
		void acquire();
		document.addEventListener('visibilitychange', visible);
		return () => {
			document.removeEventListener('visibilitychange', visible);
			void lock?.release();
		};
	});
</script>

<svelte:head><title>{t.shop.title}</title></svelte:head>

<div class="page">
	<header>
		<div class="top">
			<a href={href('/(tabs)')} class="back">{t.shop.back}</a>
			{#if awake}<span class="awake">{t.shop.awake}</span>{/if}
			<a class="cards" href={href('/cards')}>{t.cards.open}</a>
			<button type="button" class="add" aria-label={t.shop.add} onclick={app.openAdd}>
				<svg
					width="22"
					height="22"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.4"
					stroke-linecap="round"
					aria-hidden="true"
				>
					<path d="M12 5v14M5 12h14" />
				</svg>
			</button>
		</div>
		<div class="title">
			<h1>{t.shop.title}</h1>
			{#if total}<span class="count">{t.shop.remaining(left, total)}</span>{/if}
		</div>
		{#if list}
			{#if shops.length > 1}
				<button
					type="button"
					class="shop"
					aria-label={t.shop.shopLabel(shopName(shop))}
					onclick={openShops}
				>
					<svg
						width="16"
						height="16"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z" />
						<circle cx="12" cy="10" r="2.5" />
					</svg>
					{shopName(shop)}
					<span aria-hidden="true">▾</span>
				</button>
			{:else}
				<button type="button" class="shop quiet" onclick={openShops}>{t.shop.otherShop}</button>
			{/if}
		{/if}
		{#if total}
			<div
				class="bar"
				role="progressbar"
				aria-label={t.shop.progress}
				aria-valuemin="0"
				aria-valuemax={total}
				aria-valuenow={total - left}
			>
				<div style:width="{((total - left) / total) * 100}%"></div>
			</div>
			<p class="stats">
				{skipped
					? `${t.shop.inCart(inCart)} · ${t.shop.notBought(skipped)}`
					: t.shop.inCart(inCart)}
			</p>
		{/if}
	</header>

	<div class="content">
		{#if !trip}
			<p class="muted">{t.shop.noTrip}</p>
			{#if list}
				<button type="button" class="primary" onclick={() => void app.startShopping(list.id)}>
					{t.shop.start}
				</button>
			{/if}
		{:else if !total}
			<p class="muted">{t.shop.empty}</p>
		{:else}
			{#if grouped.unplaced.length}
				<section>
					<h2>{t.shop.groupNew}</h2>
					<ul class="box">
						{#each grouped.unplaced as entry (entry.id)}
							<ShopRow
								{entry}
								isNew={isNew(entry)}
								sub={sub(entry)}
								ontoggle={() => toggle(entry)}
								onnotbought={(r: NotBoughtReason | null) => markNotBought(entry, r)}
								onundo={() => void send({ type: 'untick', entryId: entry.id }, entry)}
								onlongpress={() => (dating = { entryId: entry.id, asked: false })}
							>
								{#snippet extra()}
									{#if dating?.entryId === entry.id}
										<ExpiryPanel
											{entry}
											{today}
											asked={dating.asked}
											onset={(date: string | null, kind: 'use_by' | 'best_before') =>
												setExpiry(entry, date, kind)}
											onclose={() => (dating = null)}
										/>
									{/if}
								{/snippet}
							</ShopRow>
						{/each}
					</ul>
				</section>
			{/if}
			{#if grouped.placed.length}
				<section>
					<h2>{t.shop.groupAll}</h2>
					<ul class="box">
						{#each grouped.placed as { entry, gapBefore } (entry.id)}
							<ShopRow
								{entry}
								isNew={isNew(entry)}
								{gapBefore}
								sub={sub(entry)}
								ontoggle={() => toggle(entry)}
								onnotbought={(r: NotBoughtReason | null) => markNotBought(entry, r)}
								onundo={() => void send({ type: 'untick', entryId: entry.id }, entry)}
								onlongpress={() => (dating = { entryId: entry.id, asked: false })}
							>
								{#snippet extra()}
									{#if dating?.entryId === entry.id}
										<ExpiryPanel
											{entry}
											{today}
											asked={dating.asked}
											onset={(date: string | null, kind: 'use_by' | 'best_before') =>
												setExpiry(entry, date, kind)}
											onclose={() => (dating = null)}
										/>
									{/if}
								{/snippet}
							</ShopRow>
						{/each}
					</ul>
				</section>
			{/if}
			<p class="hint">{t.shop.hint}</p>
		{/if}
	</div>

	{#if trip}
		<footer>
			<button type="button" class="done" onclick={finish}>{t.shop.done}</button>
			<p>{t.shop.doneHint}</p>
		</footer>
	{/if}
</div>

{#if !sync.online}
	<p class="offline" role="status">{t.common.offline}</p>
{/if}

{#if list}
	<ShopSheet
		open={page.state.sheet === 'shop'}
		{shops}
		currentId={shopId}
		suggestedName={cardName || undefined}
		taken={(view.shops ?? []).flatMap((s) => (s.name ? [s.name] : []))}
		onclose={() => history.back()}
		onpick={(id: number) => {
			history.back();
			if (id !== shopId)
				sendShop({ id: newMutationId(), type: 'set_shop', listId: list.id, shopId: id });
		}}
		oncreate={(name: string, currentName: string | undefined) =>
			sendShop({ id: newMutationId(), type: 'create_shop', listId: list.id, name, currentName })}
		onrename={(id: number, name: string) =>
			sendShop({ id: newMutationId(), type: 'rename_shop', shopId: id, name })}
	/>
{/if}

<style>
	.page {
		max-width: 560px;
		margin: 0 auto;
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}

	header {
		position: sticky;
		top: 0;
		z-index: 5;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px var(--gutter) 14px;
		background: var(--c-ground);
		border-bottom: 1px solid var(--c-border);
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

	.cards {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 10px;
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
	}

	.shop {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: var(--touch);
		margin: -6px 0;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: 22px;
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.shop.quiet {
		padding: 0 2px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-weight: 500;
	}

	.add {
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
		border: 0;
		border-radius: 22px;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		cursor: pointer;
	}

	.awake {
		flex: 1;
		padding-right: 10px;
		text-align: right;
		font-size: 12px;
		color: var(--c-muted);
	}

	.title {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
	}

	.count {
		font-size: 15px;
		font-weight: 600;
		white-space: nowrap;
	}

	.bar {
		height: 6px;
		border-radius: 3px;
		background: var(--c-track);
		overflow: hidden;
	}

	.bar div {
		height: 100%;
		border-radius: 3px;
		background: var(--c-primary-fill);
		transition: width 200ms;
	}

	.stats {
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.content {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 16px var(--gutter);
	}

	h2 {
		margin: 0 0 6px 2px;
		font-family: var(--font-body);
		font-size: 12px;
		font-weight: 600;
		color: var(--c-muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.box {
		margin: 0;
		padding: 0;
		list-style: none;
		border-radius: var(--radius-lg);
		border: 1px solid var(--c-border);
		overflow: hidden;
		background: var(--c-surface);
	}

	.hint,
	.muted {
		margin: 0;
		font-size: 13px;
		color: var(--c-muted);
		text-align: center;
	}

	.muted {
		font-size: 15px;
		text-align: left;
	}

	footer {
		position: sticky;
		bottom: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px var(--gutter) calc(16px + var(--safe-bottom));
		border-top: 1px solid var(--c-border);
		background: var(--c-ground);
	}

	footer p {
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
		text-align: center;
	}

	.done,
	.primary {
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
	}

	.done {
		background: var(--c-inverse);
		color: var(--c-on-inverse);
	}

	.primary {
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.offline {
		position: fixed;
		inset: auto 0 calc(110px + var(--safe-bottom)) 0;
		margin: 0 var(--gutter);
		padding: 8px 12px;
		border-radius: var(--radius);
		background: var(--c-warn-tint);
		border: 1px solid var(--c-warn-border);
		color: var(--c-warn);
		font-size: 13px;
		font-weight: 500;
		text-align: center;
	}
</style>

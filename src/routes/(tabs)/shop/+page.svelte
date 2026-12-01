<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { ui } from '#lib/client/ui.svelte.ts';
	import { useApp } from '#lib/client/view.ts';
	import ExpiryPanel from '#lib/components/ExpiryPanel.svelte';
	import ShopRow from '#lib/components/ShopRow.svelte';
	import { toIsoDate } from '#lib/week.ts';
	import { nl } from '#lib/i18n/nl.ts';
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
	let awake = $state(false);

	function sub(entry: EntryView): string {
		const parts = [
			entry.meals.join(', '),
			entry.addedBy.length ? nl.list.addedBy(entry.addedBy) : ''
		];
		if (!entry.order.placed && grouped.unplaced.includes(entry)) parts.unshift(nl.shop.new);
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
				if (results.some((r) => !r.ok)) toasts.show(nl.common.failed);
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
				if (!known.has(e.id) && isNew(e) && by) toasts.show(nl.shop.addedWhileShopping(by, e.name));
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
			.then((r) => r.some((x) => !x.ok) && toasts.show(nl.common.failed));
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
		const [result] = await sync.send({ id: newMutationId(), type: 'end_trip', tripId: trip.id });
		if (result?.ok) {
			// straight to the loyalty cards for the checkout
			await goto(resolve(`/cards?klaar=${inCart}`));
		} else toasts.show(nl.common.failed);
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

<svelte:head><title>{nl.shop.title}</title></svelte:head>

<div class="page">
	<header>
		<div class="top">
			<a href={resolve('/(tabs)')} class="back">{nl.shop.back}</a>
			{#if awake}<span class="awake">{nl.shop.awake}</span>{/if}
			<a class="cards" href={resolve('/cards')}>{nl.cards.open}</a>
			<button type="button" class="add" aria-label={nl.shop.add} onclick={app.openAdd}>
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
			<h1>{nl.shop.title}</h1>
			{#if total}<span class="count">{nl.shop.remaining(left, total)}</span>{/if}
		</div>
		{#if total}
			<div
				class="bar"
				role="progressbar"
				aria-label={nl.shop.progress}
				aria-valuemin="0"
				aria-valuemax={total}
				aria-valuenow={total - left}
			>
				<div style:width="{((total - left) / total) * 100}%"></div>
			</div>
			<p class="stats">
				{nl.shop.inCart(inCart)}{#if skipped}&nbsp;· {nl.shop.notBought(skipped)}{/if}
			</p>
		{/if}
	</header>

	<div class="content">
		{#if !trip}
			<p class="muted">{nl.shop.noTrip}</p>
			{#if list}
				<button type="button" class="primary" onclick={() => void app.startShopping(list.id)}>
					{nl.shop.start}
				</button>
			{/if}
		{:else if !total}
			<p class="muted">{nl.shop.empty}</p>
		{:else}
			{#if grouped.unplaced.length}
				<section>
					<h2>{nl.shop.groupNew}</h2>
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
					<h2>{nl.shop.groupAll}</h2>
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
			<p class="hint">{nl.shop.hint}</p>
		{/if}
	</div>

	{#if trip}
		<footer>
			<button type="button" class="done" onclick={finish}>{nl.shop.done}</button>
			<p>{nl.shop.doneHint}</p>
		</footer>
	{/if}
</div>

{#if !sync.online}
	<p class="offline" role="status">{nl.common.offline}</p>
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

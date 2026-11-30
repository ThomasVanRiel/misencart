<script lang="ts">
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import CheckRow from '#lib/components/CheckRow.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { relativeTime } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import { formatQty, mergeQty } from '#lib/quantity.ts';
	import type { PageProps } from './$types';

	type Line = PageProps['data']['check']['lines'][number];

	let { data }: PageProps = $props();

	const COLLAPSED = 4;
	const check = $derived(data.check);
	const toBuy = $derived(check.lines.filter((l) => l.decision === 'buy'));
	const maybe = $derived(check.lines.filter((l) => l.decision === 'have'));
	/** the person's choices, by item id; absent = the suggestion */
	const choices = new SvelteMap<number, boolean>();
	let expanded = $state(false);
	let saving = $state(false);

	const isChecked = (l: Line) => choices.get(l.itemId) ?? l.decision === 'buy';
	/** products already on the list the person chose to share (not add to) */
	const shared = new SvelteSet<number>();
	const count = $derived(
		check.lines.filter(isChecked).length + check.onList.filter((o) => !shared.has(o.itemId)).length
	);
	const visibleMaybe = $derived(expanded ? maybe : maybe.slice(0, COLLAPSED));

	function reason(l: Line): string {
		const parts: string[] = [];
		if (l.decision === 'have' && isChecked(l)) return nl.check.markedOut;
		if (l.reason.kind === 'skipped') parts.push(nl.check.reasonSkipped(l.reason.have, l.reason.n));
		if (l.reason.kind === 'staple') parts.push(nl.check.reasonStaple);
		if (l.reason.kind === 'optional') parts.push(nl.check.reasonOptional);
		if (l.lastBoughtAt && l.decision === 'have')
			parts.push(nl.check.bought(relativeTime(l.lastBoughtAt)));
		return parts.join(' · ');
	}

	async function submit() {
		saving = true;
		const [result] = await sync.send({
			id: newMutationId(),
			type: 'check',
			listId: data.listId,
			mealIds: check.meals.map((m) => m.id),
			decisions: check.lines.map((l) => ({
				itemId: l.itemId,
				decision: isChecked(l) ? ('buy' as const) : ('have' as const)
			})),
			share: [...shared]
		});
		saving = false;
		if (result?.ok && 'added' in result.result) {
			toasts.show(nl.check.done(result.result.added));
			await goto(resolve('/(tabs)'));
		} else {
			toasts.show(nl.common.failed);
		}
	}
</script>

<svelte:head><title>{nl.check.title}</title></svelte:head>

<main>
	<header>
		<a href={resolve('/(tabs)')} class="back">{nl.check.back}</a>
		<h1>{nl.check.title}</h1>
		{#if check.meals.length}
			<p class="sub">
				{nl.check.summary(
					check.meals.length,
					check.lines.length + check.onList.length,
					check.onList.length
				)}
			</p>
		{/if}
	</header>

	{#if !check.meals.length}
		<p class="nothing">{nl.check.nothing}</p>
		<a class="primary" href={resolve('/(tabs)')}>{nl.check.toList}</a>
	{:else}
		{#if toBuy.length}
			<section>
				<div class="head">
					<h2>{nl.check.toBuy}</h2>
					<span>{nl.check.toBuyHint}</span>
				</div>
				<ul class="box">
					{#each toBuy as line (line.itemId)}
						<CheckRow
							name={line.name}
							sub={line.meals.join(', ')}
							qty={line.qty}
							checked={isChecked(line)}
							ontoggle={() => choices.set(line.itemId, !isChecked(line))}
						/>
					{/each}
				</ul>
			</section>
		{/if}

		{#if maybe.length}
			<section>
				<div class="head-col">
					<div class="head">
						<h2>{nl.check.maybeHome}</h2>
						{#if maybe.length > COLLAPSED && !expanded}
							<button type="button" class="more" onclick={() => (expanded = true)}>
								{nl.check.more(maybe.length - COLLAPSED)}
							</button>
						{/if}
					</div>
					<p class="hint">{nl.check.maybeHomeHint}</p>
				</div>
				<ul class="box">
					{#each visibleMaybe as line (line.itemId)}
						<CheckRow
							name={line.name}
							sub={reason(line)}
							qty={line.qty}
							checked={isChecked(line)}
							warn
							ontoggle={() => choices.set(line.itemId, !isChecked(line))}
						/>
					{/each}
				</ul>
			</section>
		{/if}

		{#if check.onList.length}
			<section>
				<div class="head-col">
					<div class="head"><h2>{nl.check.onList}</h2></div>
					<p class="hint">{nl.check.onListHint}</p>
				</div>
				<ul class="box">
					{#each check.onList as item (item.itemId)}
						{@const add = !shared.has(item.itemId)}
						<CheckRow
							name={item.name}
							sub={[
								item.meals.join(', '),
								add
									? nl.check.onListAdd(
											formatQty(item.listQty) || '–',
											formatQty(mergeQty(item.listQty, item.qty))
										)
									: nl.check.onListShared(formatQty(item.listQty))
							]
								.filter(Boolean)
								.join(' · ')}
							qty={item.qty}
							checked={add}
							ontoggle={() =>
								shared.has(item.itemId) ? shared.delete(item.itemId) : shared.add(item.itemId)}
						/>
					{/each}
				</ul>
			</section>
		{/if}

		<div class="actions">
			<button type="button" class="primary" disabled={saving} onclick={submit}>
				{nl.check.submit(count)}
			</button>
		</div>
	{/if}
</main>

<Toast />

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 20px var(--gutter) 24px;
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-height: 100dvh;
	}

	header {
		display: flex;
		flex-direction: column;
		gap: 2px;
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

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 13px;
		color: var(--c-muted);
	}

	.head-col {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
		color: var(--c-ink);
	}

	.hint {
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.more {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-warn);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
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

	.nothing {
		margin: 0;
		color: var(--c-muted);
	}

	.actions {
		position: sticky;
		bottom: 0;
		margin-top: auto;
		padding: 12px 0 calc(8px + var(--safe-bottom));
		background: linear-gradient(transparent, var(--c-ground) 30%);
	}

	.primary {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 100%;
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary);
		color: #fff;
		font-size: 16px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.primary:disabled {
		opacity: 0.6;
	}
</style>

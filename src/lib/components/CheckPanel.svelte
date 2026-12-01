<!--
	Ingrediënten nakijken: what the planned meals need, split into "to buy", "maybe at home"
	and "already on the list". A page on a phone, a side panel on a large screen.
-->
<script lang="ts">
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import type { Snippet } from 'svelte';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import CheckRow from './CheckRow.svelte';
	import { relativeTime } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import { formatQty, mergeQty } from '#lib/quantity.ts';
	import type { CheckView } from '#lib/server/recipes/check.ts';

	type Line = CheckView['lines'][number];

	interface Props {
		check: CheckView;
		/** the weekly list the ingredients go on */
		listId: number;
		/** id for the h1 (names the side panel) */
		titleId?: string;
		/** back link or close button above the title */
		back: Snippet;
		/** nothing to check: what to offer instead */
		nothing: Snippet;
		/** after the ingredients went on the list */
		ondone: () => void;
	}

	let { check, listId, titleId, back, nothing, ondone }: Props = $props();

	const COLLAPSED = 4;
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

	/** "Alles" / "Geen" per group */
	function setAll(lines: Line[], on: boolean) {
		for (const l of lines) choices.set(l.itemId, on);
	}
	const allOn = (lines: Line[]) => lines.every(isChecked);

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
			listId,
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
			ondone();
		} else {
			toasts.show(nl.common.failed);
		}
	}
</script>

<header>
	{@render back()}
	<h1 id={titleId}>{nl.check.title}</h1>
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

{#snippet toggle(group: string, on: boolean, set: (on: boolean) => void)}
	<button
		type="button"
		class="toggle"
		aria-label={on ? nl.check.noneLabel(group) : nl.check.allLabel(group)}
		onclick={() => set(!on)}
	>
		{on ? nl.check.none : nl.check.all}
	</button>
{/snippet}

{#if !check.meals.length}
	<p class="nothing">{nl.check.nothing}</p>
	{@render nothing()}
{:else}
	{#if toBuy.length}
		<section>
			<div class="head">
				<h2>{nl.check.toBuy}</h2>
				<span class="right">
					<span>{nl.check.toBuyHint}</span>
					{@render toggle(nl.check.toBuy, allOn(toBuy), (on) => setAll(toBuy, on))}
				</span>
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
					<span class="right">
						{#if maybe.length > COLLAPSED && !expanded}
							<button type="button" class="more" onclick={() => (expanded = true)}>
								{nl.check.more(maybe.length - COLLAPSED)}
							</button>
						{/if}
						{@render toggle(nl.check.maybeHome, allOn(maybe), (on) => {
							setAll(maybe, on);
							// ticking everything: show what got ticked
							if (on) expanded = true;
						})}
					</span>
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
				<div class="head">
					<h2>{nl.check.onList}</h2>
					{@render toggle(nl.check.onList, shared.size === 0, (on) => {
						if (on) shared.clear();
						else for (const o of check.onList) shared.add(o.itemId);
					})}
				</div>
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

<style>
	header {
		display: flex;
		flex-direction: column;
		gap: 2px;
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

	.right {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.toggle {
		min-height: var(--touch);
		min-width: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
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
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.primary:disabled {
		opacity: 0.6;
	}
</style>

<!--
	The shared list: list tabs, the check banner, regulars, entries in walking order, shop button.
	The Lijst tab on a phone; the right column of the week on a large screen (`desk`), where
	products and recipes can be dropped on it from the library.
-->
<script lang="ts">
	import { href } from '#lib/href.ts';
	import { libraryDrag } from '#lib/client/drag.svelte.ts';
	import { ui } from '#lib/client/ui.svelte.ts';
	import { useApp } from '#lib/client/view.ts';
	import EntryRow from './EntryRow.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { groupByOrder } from '#lib/ordering.ts';
	import { formatQty } from '#lib/quantity.ts';
	import type { EntryView } from '#lib/types.ts';

	interface Props {
		/** right column of the large-screen week */
		desk?: boolean;
	}

	let { desk = false }: Props = $props();
	const app = useApp();
	const view = $derived(app.view());
	const active = $derived(view.lists.find((l) => l.kind === ui.activeList) ?? view.lists[0]);
	const entries = $derived(
		view.entries.filter((e) => e.listId === active?.id && e.status !== 'bought')
	);
	const grouped = $derived(groupByOrder(entries));
	const trip = $derived(view.trips.find((t) => t.listId === active?.id));
	let remind = $state(false);

	/** Meals still waiting to be checked? Say so before leaving for the shop. */
	function start() {
		if (!active) return;
		if (pending && !trip && active.kind === 'weekly') remind = true;
		else void app.startShopping(active.id);
	}
	const regulars = $derived(active ? (view.regulars[active.id] ?? []) : []);
	const categories = $derived(new Map(view.categories.map((c) => [c.id, c])));
	const categoryOf = (entry: EntryView) =>
		entry.categoryId === null ? undefined : categories.get(entry.categoryId);
	/** "Nog niets uit Zuivel": usually bought here, nothing on the list now */
	const missing = $derived(
		(active ? (view.missingCategories[active.id] ?? []) : [])
			.map((id) => categories.get(id)?.name)
			.filter((name): name is string => !!name)
	);
	const pending = $derived(view.pendingCheck);
	const removed = $derived((view.removed ?? []).filter((r) => r.listId === active?.id));

	function drop(event: DragEvent) {
		const item = libraryDrag.take(event);
		if (!item) return;
		if (item.kind === 'recipe') void app.planRecipe(item.id);
		else app.add([{ item: { id: item.id, name: item.name }, line: { name: item.name, qty: [] } }]);
	}
</script>

{#if desk}
	<div class="desk-head">
		<h2 class="desk-title">{t.list.title}</h2>
		<span>{t.desk.liveShared(active?.openCount ?? 0)}</span>
	</div>
{/if}

<div role="tablist" aria-label={t.list.listsLabel} class="segmented">
	{#each view.lists as list (list.id)}
		<button
			type="button"
			role="tab"
			id="list-tab-{list.kind}"
			aria-controls="list-panel"
			aria-selected={list.id === active?.id}
			onclick={() => ui.setActiveList(list.kind)}
		>
			{t.list.tabWithCount(t.list.kind[list.kind], list.openCount)}
		</button>
	{/each}
</div>

{#if pending && !desk}
	<a class="banner" href={href('/check')} onclick={app.checkLink}>
		<span class="banner-text">
			<b>
				{pending.meals.length === 1
					? t.list.pendingOne(pending.meals[0].addedBy, pending.meals[0].title)
					: t.list.pendingMany(pending.meals.length)}
			</b>
			<span>{t.list.pendingItems(pending.items)}</span>
		</span>
		<span class="banner-link">{t.list.checkLink}</span>
	</a>
{/if}

<button type="button" class="add-bar" onclick={app.openAdd}>
	<svg
		width="18"
		height="18"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		aria-hidden="true"
	>
		<path d="M12 5v14M5 12h14" />
	</svg>
	{t.list.addPlaceholder}
</button>

{#if regulars.length}
	<section class="regulars">
		<h2>{t.list.regulars}</h2>
		<div class="chips">
			{#each regulars as item (item.id)}
				<button
					type="button"
					class="chip"
					aria-label={t.list.addRegularLabel(item.name)}
					onclick={() =>
						app.add([
							{ item: { id: item.id, name: item.name }, line: { name: item.name, qty: [] } }
						])}
				>
					{t.list.addRegular(item.name)}
				</button>
			{/each}
		</div>
	</section>
{/if}

<div
	role="group"
	class="drop"
	class:desk
	class:drop-over={libraryDrag.isOver('list')}
	ondragover={desk ? (e) => libraryDrag.accept(e, 'list', () => true) : undefined}
	ondragleave={desk ? () => (libraryDrag.over = null) : undefined}
	ondrop={desk ? drop : undefined}
>
	<div role="tabpanel" id="list-panel" aria-labelledby="list-tab-{active?.kind}">
		{#if entries.length}
			{#if grouped.unplaced.length}
				<h2 class="group">{t.list.groupNew}</h2>
				<ul class="box">
					{#each grouped.unplaced as entry (entry.id)}
						<EntryRow
							{entry}
							category={categoryOf(entry)}
							ontick={() => void app.tick(entry)}
							onopen={() => void app.openEntry(entry)}
							onremove={() => void app.remove(entry)}
						/>
					{/each}
				</ul>
			{/if}
			{#if grouped.placed.length}
				{#if grouped.unplaced.length || grouped.placed.some((p) => p.entry.order.placed)}
					<h2 class="group">{t.list.groupOrdered}</h2>
				{/if}
				<ul class="box">
					{#each grouped.placed as { entry, gapBefore } (entry.id)}
						<EntryRow
							{entry}
							{gapBefore}
							category={categoryOf(entry)}
							ontick={() => void app.tick(entry)}
							onopen={() => void app.openEntry(entry)}
							onremove={() => void app.remove(entry)}
						/>
					{/each}
				</ul>
			{/if}
			{#if missing.length}<p class="missing">{t.categories.missing(missing)}</p>{/if}
		{:else}
			<p class="empty">{desk ? t.desk.listEmpty : t.list.empty}</p>
		{/if}
	</div>
</div>

{#if removed.length}
	<details class="removed">
		<summary>{t.list.recentlyRemoved(removed.length)}</summary>
		<ul class="box">
			{#each removed as r (r.target)}
				{@const qty = formatQty(r.qty)}
				<li>
					<span class="removed-name">
						{r.name}{#if qty}&nbsp;<b>{qty}</b>{/if}
					</span>
					<button
						type="button"
						aria-label={t.list.restoreLabel(r.name)}
						onclick={() => app.restore(r)}
					>
						{t.list.restore}
					</button>
				</li>
			{/each}
		</ul>
	</details>
{/if}

{#if entries.length || trip}
	<div class="start">
		{#if remind && pending && !trip}
			<div class="reminder" role="alert">
				<b>{t.list.reminderTitle(pending.items)}</b>
				<span>{t.list.reminderText}</span>
				<div class="reminder-actions">
					<a class="primary small" href={href('/check')} onclick={app.checkLink}>
						{t.list.reminderCheck}
					</a>
					<button
						type="button"
						class="secondary small"
						onclick={() => active && void app.startShopping(active.id)}
					>
						{t.list.reminderSkip}
					</button>
				</div>
			</div>
		{:else}
			<button type="button" class="primary" onclick={start}>
				{trip ? t.list.continueShopping : t.list.startShopping}
			</button>
		{/if}
	</div>
{/if}

<style>
	.desk-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
		font-size: 12px;
		color: var(--c-muted);
	}

	.desk-title {
		font-size: 22px;
		color: var(--c-ink);
	}

	.drop.desk {
		min-height: 160px;
	}

	.drop-over {
		border-radius: var(--radius-lg);
		outline: 2px dashed var(--c-primary);
		outline-offset: 4px;
		background: var(--c-primary-tint);
	}

	.group {
		margin: 4px 0 6px 2px;
		font-family: var(--font-body);
		font-size: 12px;
		font-weight: 600;
		color: var(--c-muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	[role='tabpanel'] {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	[role='tabpanel'] .box + .group {
		margin-top: 10px;
	}

	.start {
		position: sticky;
		bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 12px);
		margin-top: auto;
		padding-top: 12px;
	}

	.reminder {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-warn-tint);
		border: 1px solid var(--c-warn-border);
		font-size: 13px;
		color: var(--c-warn-ink);
		box-shadow: 0 4px 14px rgb(0 0 0 / 0.08);
	}

	.reminder b {
		font-size: 15px;
		color: var(--c-ink);
	}

	.reminder-actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 8px;
	}

	.primary.small,
	.secondary.small {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 44px;
		box-shadow: none;
		font-size: 15px;
		text-decoration: none;
	}

	.primary.small:hover {
		color: var(--c-on-fill);
	}

	.secondary.small {
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		color: var(--c-ink);
		font-weight: 600;
		cursor: pointer;
	}

	.primary {
		width: 100%;
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
		box-shadow: 0 4px 14px rgb(0 0 0 / 0.08);
	}

	.segmented {
		display: flex;
		padding: 3px;
		background: var(--c-border);
		border-radius: var(--radius);
	}

	.segmented button {
		flex: 1;
		height: 38px;
		border: 0;
		border-radius: 9px;
		background: none;
		font-size: 14px;
		font-weight: 500;
		color: var(--c-muted-strong);
		cursor: pointer;
	}

	.segmented button[aria-selected='true'] {
		background: var(--c-surface);
		font-weight: 600;
		color: var(--c-ink);
	}

	.add-bar {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		padding: 0 14px;
		background: var(--c-surface);
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		color: var(--c-muted);
		font-size: 15px;
		text-align: left;
		cursor: text;
	}

	.banner {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		border-radius: var(--radius);
		background: var(--c-warn-tint);
		border: 1px solid var(--c-warn-border);
		color: var(--c-ink);
		text-decoration: none;
	}

	.banner-text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 1px;
		font-size: 12px;
		color: var(--c-warn-ink);
	}

	.banner-text b {
		font-size: 14px;
		font-weight: 600;
		color: var(--c-ink);
	}

	.banner-link {
		font-size: 14px;
		font-weight: 600;
		color: var(--c-warn);
	}

	.regulars {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.regulars h2 {
		font-family: var(--font-body);
		font-size: 12px;
		font-weight: 400;
		color: var(--c-muted);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		height: 44px;
		padding: 0 14px;
		border-radius: 22px;
		border: 1px dashed var(--c-control);
		background: none;
		font-size: 14px;
		font-weight: 500;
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

	.removed summary {
		display: flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 2px;
		font-size: 12px;
		font-weight: 600;
		color: var(--c-muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		cursor: pointer;
		list-style: none;
	}

	.removed summary::-webkit-details-marker {
		display: none;
	}

	.removed summary::before {
		content: '›';
		display: inline-block;
		width: 1em;
		font-size: 16px;
		transition: transform 120ms;
	}

	.removed[open] summary::before {
		transform: rotate(90deg);
	}

	.removed li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		padding: 0 6px 0 14px;
		color: var(--c-muted-strong);
	}

	.removed li + li {
		border-top: 1px solid var(--c-border);
	}

	.removed-name {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.removed button {
		min-height: var(--touch);
		padding: 0 12px;
		border: 0;
		border-radius: 8px;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.missing {
		margin: 8px 4px 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.empty {
		margin: 0;
		padding: 28px 16px;
		text-align: center;
		color: var(--c-muted);
	}
</style>

<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto, pushState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { refreshList } from '#lib/client/refresh.ts';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { ui } from '#lib/client/ui.svelte.ts';
	import { provideApp } from '#lib/client/view.ts';
	import AddSheet from '#lib/components/AddSheet.svelte';
	import EntrySheet from '#lib/components/EntrySheet.svelte';
	import TabBar from '#lib/components/TabBar.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import { newMutationId, type Mutation } from '#lib/mutations.ts';
	import { applyPending } from '#lib/optimistic.ts';
	import type { Qty } from '#lib/quantity.ts';
	import type { AddRequest, EntryView } from '#lib/types.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const view = $derived({
		...data.view,
		...applyPending(data.view, sync.pendingFor(data.view.version))
	});

	$effect(() => {
		const version = data.view.version;
		untrack(() => sync.observe(version));
	});

	const activeList = $derived(view.lists.find((l) => l.kind === ui.activeList) ?? view.lists[0]);
	const weeklyCount = $derived(view.lists.find((l) => l.kind === 'weekly')?.openCount ?? 0);

	// Shallow routing: opening a sheet adds a history entry, so back closes it first.
	const openAdd = () => void pushState('', { sheet: 'add' });
	const closeSheet = () => history.back();
	const entryInSheet = $derived(
		page.state.sheet === 'entry' ? view.entries.find((e) => e.id === page.state.entryId) : undefined
	);

	async function send(...mutations: Mutation[]) {
		const results = await sync.send(...mutations);
		if (results.some((r) => !r.ok)) toasts.show(nl.common.failed);
		return results;
	}

	/**
	 * No amount typed and the product isn't on this list yet: use the amount usually bought.
	 * (Already on the list: no amount keeps the amount there.)
	 */
	function withUsual(r: AddRequest) {
		if (r.line.qty.length || !('id' in r.item) || !activeList) return r.line.qty;
		const id = r.item.id;
		if (
			view.entries.some(
				(e) => e.listId === activeList.id && e.itemId === id && e.status !== 'bought'
			)
		)
			return r.line.qty;
		return view.catalog.find((c) => c.id === id)?.usualQty ?? r.line.qty;
	}

	function add(requests: AddRequest[]) {
		if (!activeList) return;
		const mutations: Mutation[] = requests.map((r) => ({
			id: newMutationId(),
			type: 'add',
			listId: activeList.id,
			item: 'id' in r.item ? { id: r.item.id } : { name: r.item.name },
			qty: withUsual(r),
			search: r.search
		}));
		void send(...mutations);

		const listName = nl.list.kind[activeList.kind];
		const first = 'id' in requests[0].item ? requests[0].item.name : requests[0].line.name;
		const message =
			requests.length > 1
				? nl.add.addedMany(requests.length)
				: activeList.kind === 'weekly'
					? nl.add.added(first)
					: nl.add.addedTo(first, listName);
		toasts.show(message, {
			label: nl.common.undo,
			run: () =>
				void send(
					...mutations.map((m) => ({
						id: newMutationId(),
						type: 'undo_add' as const,
						target: m.id
					}))
				)
		});
	}

	/** The server id of an entry, waiting for its add to be confirmed if needed. */
	async function confirmedId(entry: EntryView): Promise<number | undefined> {
		if (entry.id > 0) return entry.id;
		const result = entry.pendingAdd ? await sync.resultOf(entry.pendingAdd) : undefined;
		return result?.ok && 'entryId' in result.result ? result.result.entryId : undefined;
	}

	async function tick(entry: EntryView) {
		const entryId = await confirmedId(entry);
		if (!entryId) return;
		void send({ id: newMutationId(), type: 'tick', entryId });
		toasts.show(nl.list.ticked(entry.name), {
			label: nl.common.undo,
			run: () => void send({ id: newMutationId(), type: 'untick', entryId })
		});
	}

	async function planRecipe(recipeId: number) {
		const [result] = await send({ id: newMutationId(), type: 'plan_meal', recipeId });
		if (result?.ok) await goto(resolve('/check'), { replaceState: page.state.sheet === 'add' });
	}

	async function openEntry(entry: EntryView) {
		const entryId = await confirmedId(entry);
		if (entryId) void pushState('', { sheet: 'entry', entryId });
	}

	function saveQty(entry: EntryView, qty: Qty) {
		if (JSON.stringify(qty) !== JSON.stringify(entry.qty)) {
			void send({ id: newMutationId(), type: 'set_qty', entryId: entry.id, qty });
		}
		closeSheet();
	}

	async function remove(entry: EntryView) {
		const entryId = await confirmedId(entry);
		if (!entryId) return;
		void send({ id: newMutationId(), type: 'remove', entryId });
		if (page.state.sheet === 'entry') closeSheet();
		toasts.show(nl.entry.removed(entry.name), {
			label: nl.common.undo,
			run: () =>
				void send({
					id: newMutationId(),
					type: 'add',
					listId: entry.listId,
					item: { id: entry.itemId },
					qty: entry.qty
				})
		});
	}

	/** shop mode is full screen: no tab bar, no add button */
	const shopping = $derived(page.route.id === '/(tabs)/shop');

	onMount(() => {
		sync.setHousehold(data.household.id);
		void sync.restore();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const refresh = () => {
			clearTimeout(timer);
			timer = setTimeout(() => void refreshList(), 150);
		};
		const events = new EventSource('/api/stream');
		events.addEventListener('change', refresh);
		// After a dropped connection, catch up on anything missed.
		let connected = false;
		events.addEventListener('open', () => {
			if (connected) refresh();
			connected = true;
		});

		const online = () => {
			sync.retry();
			refresh();
		};
		const visible = () => {
			if (document.visibilityState === 'visible') refresh();
		};
		window.addEventListener('online', online);
		document.addEventListener('visibilitychange', visible);
		return () => {
			clearTimeout(timer);
			events.close();
			window.removeEventListener('online', online);
			document.removeEventListener('visibilitychange', visible);
		};
	});

	async function startShopping(listId: number) {
		const [result] = await send({ id: newMutationId(), type: 'start_trip', listId });
		if (result?.ok) await goto(resolve('/(tabs)/shop'));
	}

	provideApp({
		view: () => view,
		openAdd,
		add,
		planRecipe,
		openEntry,
		tick,
		remove,
		confirmedId,
		startShopping
	});
</script>

{#if !sync.online && !shopping}
	<p class="offline" role="status">{nl.common.offline}</p>
{/if}

<!-- One wrapper either way: switching branches would re-mount the page during navigation. -->
<main class:full={shopping}>
	{@render children()}
</main>

<Toast />
{#if !shopping}
	<TabBar onadd={openAdd} listCount={weeklyCount} weekNeedsCheck={!!view.pendingCheck} />
{/if}
{#if activeList}
	<AddSheet
		open={page.state.sheet === 'add'}
		onclose={closeSheet}
		{view}
		listId={activeList.id}
		onadd={add}
		onplan={(id: number) => void planRecipe(id)}
	/>
{/if}
<EntrySheet
	open={page.state.sheet === 'entry' && !!entryInSheet}
	entry={entryInSheet}
	onclose={closeSheet}
	onsave={(qty: Qty) => entryInSheet && saveQty(entryInSheet, qty)}
	ontick={() => {
		if (entryInSheet) {
			void tick(entryInSheet);
			closeSheet();
		}
	}}
	onremove={() => entryInSheet && void remove(entryInSheet)}
/>

<style>
	main {
		min-height: 100dvh;
		max-width: 560px;
		margin: 0 auto;
		padding: 20px var(--gutter) calc(var(--tabbar-h) + var(--safe-bottom) + 76px);
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	main.full {
		display: block;
		max-width: none;
		padding: 0;
	}

	.offline {
		position: sticky;
		top: 0;
		z-index: 20;
		margin: 0;
		padding: 8px var(--gutter);
		background: var(--c-warn-tint);
		border-bottom: 1px solid var(--c-warn-border);
		color: var(--c-warn);
		font-size: 13px;
		font-weight: 500;
		text-align: center;
	}
</style>

<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { afterNavigate, goto, preloadData, pushState, replaceState } from '$app/navigation';
	import { href } from '#lib/href.ts';
	import { page } from '$app/state';
	import { rememberMain } from '#lib/client/back.ts';
	import { refreshList } from '#lib/client/refresh.ts';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { ui } from '#lib/client/ui.svelte.ts';
	import { provideApp } from '#lib/client/view.ts';
	import { wide } from '#lib/client/wide.svelte.ts';
	import AddSheet from '#lib/components/AddSheet.svelte';
	import CheckPanel from '#lib/components/CheckPanel.svelte';
	import DeskHeader from '#lib/components/DeskHeader.svelte';
	import Gingham from '#lib/components/Gingham.svelte';
	import KeysSheet from '#lib/components/KeysSheet.svelte';
	import SidePanel from '#lib/components/SidePanel.svelte';
	import EntrySheet from '#lib/components/EntrySheet.svelte';
	import PlanDaySheet from '#lib/components/PlanDaySheet.svelte';
	import TabBar from '#lib/components/TabBar.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { classifySwipe, swipeTarget, type Touch as SwipeTouch } from '#lib/gestures.ts';
	import { t } from '#lib/i18n/index.ts';
	import { newMutationId, type Mutation } from '#lib/mutations.ts';
	import { applyPending } from '#lib/optimistic.ts';
	import type { Qty } from '#lib/quantity.ts';
	import type { AddRequest, EntryView, RemovedView } from '#lib/types.ts';
	import type { IsoDate } from '#lib/week.ts';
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
		if (results.some((r) => !r.ok)) toasts.show(t.common.failed);
		return results;
	}

	function add(requests: AddRequest[]) {
		if (!activeList) return;
		const mutations: Mutation[] = requests.map((r) => ({
			id: newMutationId(),
			type: 'add',
			listId: activeList.id,
			item: 'id' in r.item ? { id: r.item.id } : { name: r.item.name },
			qty: r.line.qty,
			search: r.search
		}));
		void send(...mutations);

		const listName = t.list.kind[activeList.kind];
		const first = 'id' in requests[0].item ? requests[0].item.name : requests[0].line.name;
		const message =
			requests.length > 1
				? t.add.addedMany(requests.length)
				: activeList.kind === 'weekly'
					? t.add.added(first)
					: t.add.addedTo(first, listName);
		toasts.show(message, {
			label: t.common.undo,
			undo: true,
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
		toasts.show(t.list.ticked(entry.name), {
			label: t.common.undo,
			undo: true,
			run: () => void send({ id: newMutationId(), type: 'untick', entryId })
		});
	}

	/** Add sheet: a recipe was picked; ask for an optional day on the menu first. */
	function askDay(recipeId: number) {
		void replaceState('', { sheet: 'planDay', recipeId });
	}
	const planning = $derived(
		page.state.sheet === 'planDay'
			? view.recipes.find((r) => r.id === page.state.recipeId)
			: undefined
	);

	/** With a date it lands on the menu that day; without, a one-off. Either way: check now. */
	async function planRecipe(recipeId: number, date?: IsoDate) {
		const [result] = await send({ id: newMutationId(), type: 'plan_meal', recipeId, date });
		if (result?.ok) await openCheck();
	}

	/** The check screen: a side panel on a large screen, its own page on a phone. */
	async function openCheck() {
		const replace = page.state.sheet === 'add' || page.state.sheet === 'planDay';
		if (wide.current) {
			const loaded = await preloadData(href('/check'));
			if (loaded.type === 'loaded' && loaded.status === 200) {
				const state = { sheet: 'check' as const, check: loaded.data as App.PageState['check'] };
				if (replace) void replaceState('', state);
				else void pushState('', state);
				return;
			}
		}
		await goto(href('/check'), { replaceState: replace });
	}

	/** For links to /check: open the side panel instead when there's room. */
	function checkLink(event: MouseEvent) {
		if (!wide.current || event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		void openCheck();
	}

	function shortcuts(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
		const target = event.target as HTMLElement | null;
		if (target?.isContentEditable || target?.closest('input, textarea, select')) return;
		if (page.state.sheet || document.querySelector('dialog[open]')) return;
		const actions: Record<string, () => void> = {
			'/': () => {
				const search = document.getElementById('desk-search');
				if (search && search.offsetParent) search.focus();
				else openAdd();
			},
			t: openAdd,
			w: () => void goto(href('/(tabs)/week')),
			l: () => void goto(href('/(tabs)')),
			r: () => void goto(href('/(tabs)/recipes')),
			k: () => void openCheck(),
			'?': () => void pushState('', { sheet: 'keys' })
		};
		const action = actions[event.key];
		if (!action) return;
		event.preventDefault();
		action();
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
		const removal = newMutationId();
		void send({ id: removal, type: 'remove', entryId });
		if (page.state.sheet === 'entry') closeSheet();
		toasts.show(t.entry.removed(entry.name), {
			label: t.common.undo,
			undo: true,
			run: () => void send({ id: newMutationId(), type: 'undo_remove', target: removal })
		});
	}

	function restore(removed: RemovedView) {
		void send({ id: newMutationId(), type: 'undo_remove', target: removed.target });
	}

	// where "‹ Terug" on Instellingen returns to
	afterNavigate(({ to }) => {
		if (to?.url && to.route.id !== '/(tabs)/shop') rememberMain(to.url);
	});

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

	// ------------------------------------------------- swipes between tabs, up to add

	const TABS = ['/(tabs)/week', '/(tabs)', '/(tabs)/recipes'] as const;
	let swipeStart: (SwipeTouch & { tabBar: boolean }) | null = null;

	/** Something under the finger that handles its own sideways moves, or text being typed. */
	function ownsGesture(target: EventTarget | null): boolean {
		if (!(target instanceof Element)) return true;
		if (
			target.closest('input, textarea, select, [contenteditable="true"], dialog, [data-no-swipe]')
		)
			return true;
		for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
			const style = getComputedStyle(el);
			// swipeable rows (pan-y) and drag handles (none) take the horizontal move
			if (style.touchAction !== 'auto' && style.touchAction !== 'manipulation') return true;
			if (/(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth) return true;
		}
		return false;
	}

	function touchStart(event: TouchEvent) {
		swipeStart = null;
		if (event.touches.length !== 1 || shopping || wide.current || page.state.sheet) return;
		if (ownsGesture(event.target)) return;
		const touch = event.touches[0];
		swipeStart = {
			x: touch.clientX,
			y: touch.clientY,
			at: event.timeStamp,
			tabBar: event.target instanceof Element && !!event.target.closest('[data-tabbar]')
		};
	}

	function touchEnd(event: TouchEvent) {
		const start = swipeStart;
		swipeStart = null;
		if (!start || event.touches.length || page.state.sheet) return;
		if (window.getSelection()?.toString()) return;
		const touch = event.changedTouches[0];
		const swipe = classifySwipe(
			start,
			{ x: touch.clientX, y: touch.clientY, at: event.timeStamp },
			window.innerWidth,
			start.tabBar
		);
		if (swipe === 'up') openAdd();
		else if (swipe) {
			const current = TABS.find((id) => id === page.route.id);
			const next = current && swipeTarget(TABS, current, swipe);
			if (next) void goto(href(next));
		}
	}

	async function startShopping(listId: number) {
		const [result] = await send({ id: newMutationId(), type: 'start_trip', listId });
		if (result?.ok) await goto(href('/(tabs)/shop'));
	}

	provideApp({
		view: () => view,
		openAdd,
		add,
		planRecipe,
		openEntry,
		tick,
		remove,
		restore,
		confirmedId,
		startShopping,
		openCheck,
		checkLink
	});
</script>

<svelte:window
	onkeydown={shortcuts}
	ontouchstart={touchStart}
	ontouchend={touchEnd}
	ontouchcancel={() => (swipeStart = null)}
/>

<!-- The top chrome and main share one screen-high column, so a short page doesn't scroll. -->
<div class="page">
	{#if !shopping}
		<Gingham />
		<DeskHeader
			onadd={openAdd}
			onkeys={() => void pushState('', { sheet: 'keys' })}
			listCount={weeklyCount}
			weekNeedsCheck={!!view.pendingCheck}
		/>
	{/if}
	{#if !sync.online && !shopping}
		<p class="offline" role="status">{t.common.offline}</p>
	{/if}

	<!-- One wrapper either way: switching branches would re-mount the page during navigation. -->
	<main class:full={shopping} class:desk={page.route.id === '/(tabs)/week'}>
		{@render children()}
	</main>
</div>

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
		onplan={askDay}
	/>
{/if}
<PlanDaySheet
	open={!!planning}
	title={planning?.name ?? ''}
	onclose={closeSheet}
	onpick={(date: IsoDate) => planning && void planRecipe(planning.id, date)}
	onskip={() => planning && void planRecipe(planning.id)}
/>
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
	categories={view.categories}
	onpickcategory={(categoryId: number | null) =>
		entryInSheet &&
		entryInSheet.itemId > 0 &&
		categoryId !== entryInSheet.categoryId &&
		void send({
			id: newMutationId(),
			type: 'set_item_category',
			itemId: entryInSheet.itemId,
			categoryId
		})}
	oncreatecategory={(name: string) =>
		entryInSheet &&
		entryInSheet.itemId > 0 &&
		void send({ id: newMutationId(), type: 'create_category', name, itemId: entryInSheet.itemId })}
/>
<KeysSheet open={page.state.sheet === 'keys'} onclose={closeSheet} />
{#if page.state.check}
	{@const check = page.state.check}
	<SidePanel
		open={page.state.sheet === 'check'}
		onclose={closeSheet}
		labelledby="check-panel-title"
	>
		<CheckPanel
			check={check.check}
			listId={check.listId}
			titleId="check-panel-title"
			ondone={closeSheet}
		>
			{#snippet back()}
				<button type="button" class="panel-close" onclick={closeSheet}>{t.desk.close}</button>
			{/snippet}
			{#snippet nothing()}
				<button type="button" class="panel-done" onclick={closeSheet}>{t.desk.close}</button>
			{/snippet}
		</CheckPanel>
	</SidePanel>
{/if}

<style>
	.page {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}

	main {
		flex: 1;
		width: 100%;
		max-width: 560px;
		margin: 0 auto;
		padding: 18px var(--gutter) calc(var(--tabbar-h) + var(--safe-bottom) + 76px);
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	@media (min-width: 1100px) {
		main {
			max-width: 760px;
			padding-top: 28px;
		}

		main.desk {
			max-width: 1520px;
			padding: 24px 28px 40px;
		}
	}

	.panel-close {
		align-self: flex-start;
		min-height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.panel-done {
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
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

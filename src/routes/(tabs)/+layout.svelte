<script lang="ts">
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import AddSheet from '#lib/components/AddSheet.svelte';
	import TabBar from '#lib/components/TabBar.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Shallow routing: opening a sheet adds a history entry, so back closes it first.
	const openAdd = () => void pushState('', { sheet: 'add' });
	const closeSheet = () => history.back();
</script>

<main>
	{@render children()}
</main>

<TabBar onadd={openAdd} />
<AddSheet open={page.state.sheet === 'add'} onclose={closeSheet} />

<style>
	main {
		min-height: 100dvh;
		max-width: 560px;
		margin: 0 auto;
		padding: 20px var(--gutter) calc(var(--tabbar-h) + var(--safe-bottom) + 12px);
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
</style>

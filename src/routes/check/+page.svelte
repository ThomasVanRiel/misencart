<script lang="ts">
	import { untrack } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { sync } from '#lib/client/sync.svelte.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import CheckPanel from '#lib/components/CheckPanel.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/**
	 * "Op de lijst zetten" on a recipe plans it and opens this page with ?undo=<meal>: leaving
	 * without confirming takes that meal off again, so back is a no-op.
	 */
	const undo = untrack(() => Number(page.url.searchParams.get('undo')) || null);
	let confirmed = false;

	beforeNavigate(({ type, to }) => {
		// "leave": the tab closes or reloads; the meal stays (a reload comes back here)
		if (!undo || confirmed || type === 'leave' || to?.route.id === '/check') return;
		if (!data.check.meals.some((m) => m.id === undo)) return;
		void sync.send({ id: newMutationId(), type: 'remove_meal', mealId: undo });
	});

	function done() {
		confirmed = true;
		void goto(resolve('/(tabs)'));
	}
</script>

<svelte:head><title>{t.check.title}</title></svelte:head>

<main>
	<CheckPanel check={data.check} listId={data.listId} ondone={done}>
		{#snippet back()}
			<BackLink
				href={resolve('/(tabs)')}
				parents={['(tabs)', '/recipes/[id]', '/public/[slug]']}
				label={t.check.back}
			/>
		{/snippet}
		{#snippet nothing()}
			<a class="primary" href={resolve('/(tabs)')}>{t.check.toList}</a>
		{/snippet}
	</CheckPanel>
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

	.primary {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 100%;
		height: 52px;
		border-radius: var(--radius-lg);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		text-decoration: none;
	}
</style>

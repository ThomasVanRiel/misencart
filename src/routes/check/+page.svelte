<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import CheckPanel from '#lib/components/CheckPanel.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{nl.check.title}</title></svelte:head>

<main>
	<CheckPanel check={data.check} listId={data.listId} ondone={() => void goto(resolve('/(tabs)'))}>
		{#snippet back()}
			<a href={resolve('/(tabs)')} class="back">{nl.check.back}</a>
		{/snippet}
		{#snippet nothing()}
			<a class="primary" href={resolve('/(tabs)')}>{nl.check.toList}</a>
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

	.back {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		align-self: flex-start;
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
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

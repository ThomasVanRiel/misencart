<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { getTheme, setTheme, type ThemePick } from '#lib/client/theme.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const themes: [ThemePick, string][] = [
		['auto', nl.settings.themeAuto],
		['light', nl.settings.themeLight],
		['dark', nl.settings.themeDark]
	];
	let theme = $state<ThemePick>('auto');
	onMount(() => (theme = getTheme()));

	function pickTheme(pick: ThemePick) {
		theme = pick;
		setTheme(pick);
	}
</script>

<svelte:head><title>{nl.settings.title}</title></svelte:head>

<main>
	<BackLink href={resolve('/(tabs)')} parents={['(tabs)']} toMain label={nl.settings.back} />
	<h1>{nl.settings.title}</h1>

	<section>
		<h2>{nl.settings.device}</h2>
		<div class="box">
			<a class="row" href={resolve('/who')}>
				<span class="t">{nl.settings.youAre(data.me ?? '')}</span>
				<span class="go">{nl.settings.change} ›</span>
			</a>
			<div class="row static theme">
				<span class="t" id="theme-label">{nl.settings.theme}</span>
				<div class="segmented" role="radiogroup" aria-labelledby="theme-label">
					{#each themes as [value, label] (value)}
						<button
							type="button"
							role="radio"
							aria-checked={theme === value}
							onclick={() => pickTheme(value)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
		</div>
	</section>

	<section>
		<h2>{nl.settings.family}</h2>
		<div class="box">
			<div class="row static"><span class="t"><b>{data.family}</b></span></div>
			<a class="row" href={resolve('/products')}>
				<span class="t">
					{nl.settings.products}<span class="s">{nl.settings.productsHint}</span>
				</span>
				<span class="go">›</span>
			</a>
			<a class="row" href={resolve('/cards')}>
				<span class="t">{nl.settings.cards}<span class="s">{nl.settings.cardsHint}</span></span>
				<span class="go">›</span>
			</a>
			<a class="row" href={resolve('/connections')}>
				<span class="t">
					{nl.settings.connections}<span class="s">{nl.settings.connectionsHint}</span>
				</span>
				<span class="go">›</span>
			</a>
		</div>
	</section>

	<form
		method="POST"
		action="/who?/logout"
		onsubmit={() => navigator.serviceWorker?.controller?.postMessage({ type: 'clear-pages' })}
	>
		<button class="logout">{nl.settings.logout}</button>
	</form>
</main>

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 12px var(--gutter) 32px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	h2 {
		margin: 0 0 0 2px;
		font-family: var(--font-body);
		font-size: 12px;
		font-weight: 600;
		color: var(--c-muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.box {
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 56px;
		padding: 8px 16px;
		color: var(--c-ink);
		text-decoration: none;
	}

	.box .row + .row {
		border-top: 1px solid var(--c-border);
	}

	a.row:hover {
		background: var(--c-ground);
		color: var(--c-ink);
	}

	.t {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 15px;
	}

	.s {
		font-size: 12px;
		color: var(--c-muted);
	}

	/* on a narrow phone the choice wraps under its label */
	.row.theme {
		flex-wrap: wrap;
		row-gap: 4px;
	}

	.segmented {
		display: flex;
		margin-left: auto;
		padding: 2px;
		border-radius: 12px;
		background: var(--c-ground);
		border: 1px solid var(--c-border);
	}

	.segmented button {
		min-height: 40px;
		padding: 0 10px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: var(--c-muted-strong);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.segmented button[aria-checked='true'] {
		background: var(--c-surface);
		color: var(--c-ink);
		font-weight: 600;
		box-shadow: 0 0 0 1px var(--c-border-strong);
	}

	.go {
		color: var(--c-primary-dark);
		font-size: 14px;
		font-weight: 500;
	}

	.logout {
		width: 100%;
		min-height: 48px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-warn);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}
</style>

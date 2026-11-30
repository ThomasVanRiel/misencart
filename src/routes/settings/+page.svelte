<script lang="ts">
	import { resolve } from '$app/paths';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{nl.settings.title}</title></svelte:head>

<main>
	<a
		href={resolve('/(tabs)')}
		class="back"
		onclick={(e) => history.length > 1 && (e.preventDefault(), history.back())}
	>
		{nl.settings.back}
	</a>
	<h1>{nl.settings.title}</h1>

	<section>
		<h2>{nl.settings.device}</h2>
		<a class="row" href={resolve('/who')}>
			<span class="t">{nl.settings.youAre(data.me ?? '')}</span>
			<span class="go">{nl.settings.change} ›</span>
		</a>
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
			{#if data.isAdmin}
				<a class="row" href={resolve('/admin')}>
					<span class="t">
						{nl.settings.families}<span class="s">{nl.settings.familiesHint}</span>
					</span>
					<span class="go">›</span>
				</a>
			{/if}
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

	.back {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		align-self: flex-start;
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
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

	.box,
	section > .row {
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

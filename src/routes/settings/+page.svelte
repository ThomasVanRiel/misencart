<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { href } from '#lib/href.ts';
	import { setStructuredDefault, structuredDefault } from '#lib/client/structured.ts';
	import { ACCENTS, SWATCH, type Accent } from '#lib/accents.ts';
	import { getAccent, getTheme, setAccent, setTheme, type ThemePick } from '#lib/client/theme.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import {
		currentLocale,
		LOCALE_COOKIE,
		LOCALE_NAMES,
		LOCALES,
		t,
		type Locale
	} from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const themes: [ThemePick, string][] = [
		['auto', t.settings.themeAuto],
		['light', t.settings.themeLight],
		['dark', t.settings.themeDark]
	];
	let theme = $state<ThemePick>('auto');
	let accent = $state<Accent | null>(null);
	let structured = $state(false);
	onMount(() => {
		theme = getTheme();
		accent = getAccent();
		structured = structuredDefault();
	});

	function pickTheme(pick: ThemePick) {
		theme = pick;
		setTheme(pick);
	}

	function pickAccent(pick: Accent) {
		accent = pick;
		setAccent(pick);
	}

	const locale = currentLocale();

	/** A device preference like the theme, but the server renders with it: a cookie, then reload. */
	function pickLocale(pick: Locale) {
		if (pick === locale) return;
		const secure = location.protocol === 'https:' ? '; Secure' : '';
		document.cookie = `${LOCALE_COOKIE}=${pick}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
		navigator.serviceWorker?.controller?.postMessage({ type: 'clear-pages' });
		location.reload();
	}
</script>

<svelte:head><title>{t.settings.title}</title></svelte:head>

<main>
	<BackLink href={href('/(tabs)')} parents={['(tabs)']} toMain label={t.settings.back} />
	<h1>{t.settings.title}</h1>

	<section>
		<h2>{t.settings.device}</h2>
		<div class="box">
			<a class="row" href={href('/who')}>
				<span class="t">{t.settings.youAre(data.me ?? '')}</span>
				<span class="go">{t.settings.change} ›</span>
			</a>
			<div class="row static theme">
				<span class="t" id="language-label">{t.settings.language}</span>
				<div class="segmented" role="radiogroup" aria-labelledby="language-label">
					{#each LOCALES as value (value)}
						<button
							type="button"
							role="radio"
							lang={value}
							aria-checked={locale === value}
							onclick={() => pickLocale(value)}
						>
							{LOCALE_NAMES[value]}
						</button>
					{/each}
				</div>
			</div>
			<div class="row static theme">
				<span class="t" id="theme-label">{t.settings.theme}</span>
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
			<div class="row static theme">
				<span class="t" id="accent-label">{t.settings.accent}</span>
				<div class="swatches" role="radiogroup" aria-labelledby="accent-label">
					{#each ACCENTS as value (value)}
						<button
							type="button"
							role="radio"
							aria-checked={accent === value}
							aria-label={t.settings.accents[value]}
							title={t.settings.accents[value]}
							style:--swatch={SWATCH[value]}
							onclick={() => pickAccent(value)}
						></button>
					{/each}
				</div>
			</div>
			<button
				type="button"
				class="row switch-row"
				role="switch"
				aria-checked={structured}
				onclick={() => {
					structured = !structured;
					setStructuredDefault(structured);
				}}
			>
				<span class="t">
					{t.settings.structuredDefault}<span class="s">{t.settings.structuredDefaultHint}</span>
				</span>
				<span class="switch" aria-hidden="true"></span>
			</button>
		</div>
	</section>

	<section>
		<h2>{t.settings.family}</h2>
		<div class="box">
			<div class="row static"><span class="t"><b>{data.family}</b></span></div>
			<form
				class="row static theme"
				method="POST"
				action="?/language"
				use:enhance={() =>
					({ update }) =>
						update({ reset: false })}
			>
				<span class="t" id="names-label">
					{t.settings.familyLanguage}<span class="s">{t.settings.familyLanguageHint}</span>
				</span>
				<div class="segmented" role="radiogroup" aria-labelledby="names-label">
					{#each LOCALES as value (value)}
						<button
							name="language"
							{value}
							role="radio"
							lang={value}
							aria-checked={data.familyLanguage === value}
						>
							{LOCALE_NAMES[value]}
						</button>
					{/each}
				</div>
			</form>
			<a class="row" href={href('/products')}>
				<span class="t">
					{t.settings.products}<span class="s">{t.settings.productsHint}</span>
				</span>
				<span class="go">›</span>
			</a>
			<a class="row" href={href('/categories')}>
				<span class="t">
					{t.settings.categories}<span class="s">{t.settings.categoriesHint}</span>
				</span>
				<span class="go">›</span>
			</a>
			<a class="row" href={href('/cards')}>
				<span class="t">{t.settings.cards}<span class="s">{t.settings.cardsHint}</span></span>
				<span class="go">›</span>
			</a>
			<a class="row" href={href('/connections')}>
				<span class="t">
					{t.settings.connections}<span class="s">{t.settings.connectionsHint}</span>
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
		<button class="logout">{t.settings.logout}</button>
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

	.swatches {
		display: flex;
		margin-left: auto;
	}

	/* a 44 px target around a 28 px dot; the picked one gets a ring */
	.swatches button {
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
	}

	.swatches button::before {
		content: '';
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--swatch);
	}

	.swatches button[aria-checked='true']::before {
		box-shadow:
			0 0 0 3px var(--c-surface),
			0 0 0 5px var(--c-ink);
	}

	.switch-row {
		width: 100%;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.switch {
		flex: none;
		position: relative;
		width: 44px;
		height: 26px;
		margin-left: auto;
		border-radius: 13px;
		background: var(--c-border-strong);
		transition: background 0.15s;
	}

	.switch::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: var(--c-surface);
		transition: transform 0.15s;
	}

	.switch-row[aria-checked='true'] .switch {
		background: var(--c-primary-fill);
	}

	.switch-row[aria-checked='true'] .switch::after {
		transform: translateX(18px);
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

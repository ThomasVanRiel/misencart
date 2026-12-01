<script lang="ts">
	import { resolve } from '$app/paths';
	import Gingham from '#lib/components/Gingham.svelte';
	import Welcome from '#lib/components/Welcome.svelte';
	import { t } from '#lib/i18n/index.ts';
</script>

<svelte:head>
	<title>{t.appName}: {t.welcome.title}</title>
	<meta name="description" content={t.welcome.intro} />
</svelte:head>

<Gingham />
<Welcome />
<footer>
	<p>{t.welcome.inviteHint}</p>
	<a href={resolve('/login')}>{t.welcome.haveFamily}</a>
</footer>

<style>
	footer {
		max-width: 960px;
		margin: 0 auto;
		padding: 32px var(--gutter) 48px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	footer p {
		margin: 0;
		font-family: var(--font-heading);
		font-size: 22px;
		line-height: 1.25;
	}

	footer a {
		display: inline-flex;
		align-items: center;
		align-self: flex-start;
		min-height: var(--touch);
		font-weight: 500;
	}
</style>

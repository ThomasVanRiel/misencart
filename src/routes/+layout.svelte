<script lang="ts">
	import '@fontsource/inter/400.css';
	import '@fontsource/inter/500.css';
	import '@fontsource/inter/600.css';
	import '@fontsource/gloock/400.css';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { trackKeyboard } from '#lib/client/keyboard.ts';
	import { t } from '#lib/i18n/index.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// bottom sheets stay above the on-screen keyboard
	$effect(() => trackKeyboard());
</script>

<svelte:head>
	<title>{t.appName}</title>
	<link rel="icon" href={favicon} />
	<link rel="manifest" href="/manifest.webmanifest" />
	<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content="Boodschappen" />
</svelte:head>

{@render children()}

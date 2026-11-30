<script lang="ts">
	import '@fontsource/inter/400.css';
	import '@fontsource/inter/500.css';
	import '@fontsource/inter/600.css';
	import '@fontsource/bricolage-grotesque/700.css';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { nl } from '#lib/i18n/nl.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>{nl.appName}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

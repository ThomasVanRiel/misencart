<!--
	"‹ Terug" on a pushed page. Goes back in history when the page before was a parent
	(so scroll position and open state survive); otherwise navigates to `href`.
-->
<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import { mainScreen } from '#lib/client/back.ts';

	interface Props {
		/** where "back" goes when the previous page wasn't a parent */
		href: string;
		/** route ids that count as a parent; '(tabs)' matches every main screen */
		parents: string[];
		/** fall back to the last main screen shown instead of `href`, if any */
		toMain?: boolean;
		label: string;
	}

	let { href, parents, toMain = false, label }: Props = $props();
	let fromParent = $state(false);

	const isParent = (id: string | null) =>
		!!id && parents.some((p) => id === p || (p === '(tabs)' && id.startsWith('/(tabs)')));

	afterNavigate(({ from, type }) => {
		// enter: first page of this tab; popstate: we came back here from a child page
		if (type === 'enter') fromParent = false;
		else if (type !== 'popstate') fromParent = isParent(from?.route.id ?? null);
	});

	const target = $derived((toMain && mainScreen()) || href);

	function onclick(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		if (fromParent) history.back();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved hrefs
		else void goto(target);
	}
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved hrefs -->
<a href={target} class="back" {onclick}>{label}</a>

<style>
	.back {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		align-self: flex-start;
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
	}
</style>

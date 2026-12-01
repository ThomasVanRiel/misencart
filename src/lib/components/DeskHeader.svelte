<!-- Large-screen top bar: the tab bar's links in a row, the shortcut hint, the add button. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { nl } from '#lib/i18n/nl.ts';

	interface Props {
		onadd: () => void;
		onkeys: () => void;
		listCount?: number;
		weekNeedsCheck?: boolean;
	}

	let { onadd, onkeys, listCount = 0, weekNeedsCheck = false }: Props = $props();

	const isCurrent = (href: string) =>
		href === resolve('/(tabs)') ? page.url.pathname === href : page.url.pathname.startsWith(href);
	const links = $derived([
		{ href: resolve('/(tabs)/week'), label: nl.nav.week, dot: weekNeedsCheck },
		{
			href: resolve('/(tabs)'),
			label: listCount > 0 ? nl.nav.listWithCount(listCount) : nl.nav.list,
			dot: false
		},
		{ href: resolve('/(tabs)/recipes'), label: nl.nav.recipes, dot: false },
		{ href: resolve('/products'), label: nl.desk.tidy, dot: false }
	]);
</script>

<header>
	<span class="brand">{nl.appName}</span>
	<nav aria-label={nl.nav.label}>
		{#each links as link (link.href)}
			<a href={link.href} aria-current={isCurrent(link.href) ? 'page' : undefined}>
				{link.label}
				{#if link.dot}
					<span class="dot" role="img" aria-label={nl.nav.mealsToCheck}></span>
				{/if}
			</a>
		{/each}
	</nav>
	<button type="button" class="keys" onclick={onkeys}>
		<kbd>/</kbd>
		{nl.desk.keySearch}
		<kbd>?</kbd>
		{nl.desk.keysTitle.toLowerCase()}
	</button>
	<button type="button" class="add" onclick={onadd}>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
		{nl.nav.add}
	</button>
</header>

<style>
	header {
		display: none;
	}

	@media (min-width: 1100px) {
		header {
			position: sticky;
			top: 0;
			z-index: 10;
			display: flex;
			align-items: center;
			gap: 12px 28px;
			padding: 10px 28px;
			border-bottom: 1px solid var(--c-border);
			background: var(--c-surface);
		}
	}

	.brand {
		font-family: var(--font-heading);
		font-size: 20px;
		font-weight: 400;
	}

	nav {
		display: flex;
		gap: 4px;
	}

	nav a {
		position: relative;
		display: flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 14px;
		border-radius: 10px;
		color: var(--c-muted-strong);
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
	}

	nav a:hover {
		background: var(--c-ground);
		color: var(--c-ink);
	}

	nav a[aria-current='page'] {
		background: var(--c-primary-tint);
		color: var(--c-primary-dark);
		font-weight: 600;
	}

	.dot {
		position: absolute;
		top: 8px;
		right: 4px;
		width: 8px;
		height: 8px;
		border-radius: 4px;
		background: var(--c-warn-dot);
	}

	.keys {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: var(--touch);
		margin-left: auto;
		padding: 0 8px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: var(--c-muted);
		font-size: 13px;
		cursor: pointer;
	}

	.keys:hover {
		background: var(--c-ground);
	}

	kbd {
		padding: 2px 6px;
		border: 1px solid var(--c-border-strong);
		border-bottom-width: 2px;
		border-radius: 5px;
		background: var(--c-surface);
		color: var(--c-muted-strong);
		font: 600 11px var(--font-body);
	}

	.add {
		display: flex;
		align-items: center;
		gap: 6px;
		height: var(--touch);
		padding: 0 16px 0 12px;
		border: 0;
		border-radius: 22px;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.add:hover {
		background: var(--c-primary-fill-hover);
	}

	.add svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
	}
</style>

<script lang="ts">
	import { href } from '#lib/href.ts';
	import { canonicalPath } from '#lib/paths.ts';
	import { page } from '$app/state';
	import { t } from '#lib/i18n/index.ts';

	interface Props {
		onadd: () => void;
		/** open entries on the weekly list; shown as "Lijst · n" */
		listCount?: number;
		/** orange dot on Week when meals wait to be checked */
		weekNeedsCheck?: boolean;
	}

	let { onadd, listCount = 0, weekNeedsCheck = false }: Props = $props();

	/** also when the address is in another language ("/recettes" on a Dutch device) */
	const isCurrent = (link: string) => {
		const here = canonicalPath(page.url.pathname);
		const target = canonicalPath(link);
		return target === '/' ? here === '/' : here.startsWith(target);
	};
</script>

<!-- data-tabbar: swiping up from here opens Toevoegen (the tabs layout) -->
<nav aria-label={t.nav.label} data-tabbar>
	<a
		href={href('/(tabs)/week')}
		aria-current={isCurrent(href('/(tabs)/week')) ? 'page' : undefined}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" />
		</svg>
		{t.nav.week}
		{#if weekNeedsCheck}
			<span class="dot" role="img" aria-label={t.nav.mealsToCheck}></span>
		{/if}
	</a>
	<a href={href('/(tabs)')} aria-current={isCurrent(href('/(tabs)')) ? 'page' : undefined}>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle
				cx="4.5"
				cy="12"
				r="1"
			/><circle cx="4.5" cy="18" r="1" />
		</svg>
		{listCount > 0 ? t.nav.listWithCount(listCount) : t.nav.list}
	</a>
	<a
		href={href('/(tabs)/recipes')}
		aria-current={isCurrent(href('/(tabs)/recipes')) ? 'page' : undefined}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z" /><path d="M5 17a3 3 0 013-3h11" />
		</svg>
		{t.nav.recipes}
	</a>
	<button type="button" class="add" aria-label={t.nav.add} onclick={onadd}>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
	</button>
</nav>

<style>
	nav {
		position: fixed;
		inset: auto 0 0 0;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 4px;
		height: calc(var(--tabbar-h) + var(--safe-bottom));
		padding: 0 14px var(--safe-bottom);
		border-top: 1px solid var(--c-border);
		background: var(--c-surface);
	}

	/* large screen: DeskHeader instead */
	@media (min-width: 1100px) {
		nav {
			display: none;
		}
	}

	a {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		min-height: 56px;
		font-size: 12px;
		font-weight: 500;
		color: var(--c-muted);
		text-decoration: none;
	}

	a[aria-current='page'] {
		font-weight: 600;
		color: var(--c-primary-dark);
	}

	svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	a[aria-current='page'] svg {
		stroke-width: 2.2;
	}

	.dot {
		position: absolute;
		top: 8px;
		left: calc(50% + 8px);
		width: 8px;
		height: 8px;
		border-radius: 4px;
		background: var(--c-warn-dot);
	}

	.add {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 52px;
		height: 52px;
		margin-left: 6px;
		border: 0;
		border-radius: 26px;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		cursor: pointer;
	}

	.add:hover {
		background: var(--c-primary-fill-hover);
	}

	.add svg {
		width: 24px;
		height: 24px;
		stroke-width: 2.4;
	}
</style>

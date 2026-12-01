<!--
	Recipes as coloured tiles in two columns (Recepten and Gedeelde recepten): the icon, a small
	tag line and the name. Masonry: columns filled alternately, so the order still reads left to
	right, top to bottom, and a long name only makes its own column taller.
-->
<script lang="ts">
	import { iconColours, type RecipeIcon as RecipeIconKey } from '#lib/recipe-icons.ts';
	import RecipeIcon from './RecipeIcon.svelte';

	interface Tile {
		key: number;
		href: string;
		icon: RecipeIconKey;
		name: string;
		/** "4 ingrediënten · 30 min" */
		tag: string;
	}

	let { tiles }: { tiles: Tile[] } = $props();

	const columns = $derived([0, 1].map((c) => tiles.filter((_, i) => i % 2 === c)));
</script>

<div class="grid">
	{#each columns as column, c (c)}
		<ul>
			{#each column as tile (tile.key)}
				<li>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers resolve -->
					<a class="tile" style:--tile={iconColours(tile.icon).tile} href={tile.href}>
						<RecipeIcon icon={tile.icon} size={28} />
						{#if tile.tag}<span class="tag">{tile.tag}</span>{/if}
						{tile.name}
					</a>
				</li>
			{/each}
		</ul>
	{/each}
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: start;
		gap: 8px;
	}

	.grid ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tile {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-height: var(--touch);
		padding: 12px;
		border-radius: var(--radius-lg);
		background: var(--tile);
		color: var(--c-ink);
		font-size: 15px;
		font-weight: 500;
		text-decoration: none;
	}

	.tag {
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--c-muted-strong);
	}
</style>

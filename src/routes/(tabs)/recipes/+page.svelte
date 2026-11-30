<script lang="ts">
	import { resolve } from '$app/paths';
	import { useApp } from '#lib/client/view.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import AccountButton from '#lib/components/AccountButton.svelte';
	import { createIndex } from '#lib/search.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const app = useApp();
	const recipes = $derived(app.view().recipes);
	let query = $state('');

	const index = $derived(createIndex(recipes.map((r) => ({ ...r, aliases: [] }))));
	const shown = $derived(query.trim() ? index.search(query, 50).map((r) => r.item) : recipes);
</script>

<div class="top">
	<h1>{nl.recipes.title}</h1>
	<AccountButton name={data.me} />
</div>
<div class="top-actions">
	<a class="paste" href={resolve('/recipes/import')}>{nl.add.pasteRecipe}</a>
	<a class="new" href={resolve('/recipes/[id]', { id: 'new' })}>{nl.recipes.new}</a>
</div>
<a class="browse" href={resolve('/public')}>{nl.shared.browse}</a>

{#if recipes.length}
	<label class="search">
		<span class="visually-hidden">{nl.recipes.search}</span>
		<svg
			width="18"
			height="18"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			aria-hidden="true"
		>
			<circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
		</svg>
		<input type="search" bind:value={query} placeholder={nl.recipes.search} autocomplete="off" />
	</label>
{/if}

{#if !recipes.length}
	<p class="muted">{nl.recipes.empty}</p>
{:else if !shown.length}
	<p class="muted">{nl.recipes.noMatch}</p>
{:else}
	<ul class="grid">
		{#each shown as recipe (recipe.id)}
			<li>
				<a class="tile" href={resolve('/recipes/[id]', { id: String(recipe.id) })}>
					<span class="tag">
						{[
							nl.recipes.count(recipe.ingredientCount),
							recipe.minutes ? nl.shared.minutes(recipe.minutes) : null,
							recipe.linked ? nl.recipes.linked : null
						]
							.filter(Boolean)
							.join(' · ')}
					</span>
					{recipe.name}
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}

	.top-actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.top-actions a {
		justify-content: center;
	}

	.paste {
		display: inline-flex;
		align-items: center;
		height: var(--touch);
		padding: 0 12px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}

	.new {
		display: inline-flex;
		align-items: center;
		height: var(--touch);
		padding: 0 14px;
		border-radius: var(--radius);
		background: var(--c-primary);
		color: #fff;
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}

	.new:hover {
		color: #fff;
		background: var(--c-primary-dark);
	}

	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		padding: 0 14px;
		background: var(--c-surface);
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		color: var(--c-muted);
	}

	.search input {
		flex: 1;
		min-width: 0;
		height: 100%;
		border: 0;
		outline: 0;
		background: none;
		font-size: 16px;
		color: var(--c-ink);
	}

	.grid {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.tile {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 4px;
		min-height: 68px;
		padding: 10px 12px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border);
		background: var(--c-surface);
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
		color: var(--c-muted);
	}

	.muted {
		margin: 0;
		color: var(--c-muted);
	}

	.browse {
		display: inline-flex;
		align-items: center;
		align-self: flex-start;
		min-height: var(--touch);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}
</style>

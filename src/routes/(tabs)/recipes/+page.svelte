<script lang="ts">
	import { resolve } from '$app/paths';
	import { useApp } from '#lib/client/view.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import AccountButton from '#lib/components/AccountButton.svelte';
	import RecipeSearch from '#lib/components/RecipeSearch.svelte';
	import RecipeTiles from '#lib/components/RecipeTiles.svelte';
	import { normalizeName } from '#lib/normalize.ts';
	import { recipeIcon } from '#lib/recipe-icons.ts';
	import { TIME_FILTERS } from '#lib/recipes.ts';
	import { createIndex } from '#lib/search.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const app = useApp();
	const recipes = $derived(app.view().recipes);
	let query = $state('');
	let ingredient = $state('');
	let max = $state('');

	const index = $derived(createIndex(recipes.map((r) => ({ ...r, aliases: [] }))));
	const searched = $derived(query.trim() ? index.search(query, 50).map((r) => r.item) : recipes);

	// products whose name or a synonym contains the typed ingredient
	const ingredientIds = $derived.by(() => {
		const q = normalizeName(ingredient);
		if (!q) return null;
		return new Set(
			app
				.view()
				.catalog.filter((c) => [c.name, ...c.aliases].some((n) => normalizeName(n).includes(q)))
				.map((c) => c.id)
		);
	});
	const shown = $derived(
		searched.filter(
			(r) =>
				(!ingredientIds || r.itemIds.some((id) => ingredientIds.has(id))) &&
				(!max || (r.minutes !== null && r.minutes <= Number(max)))
		)
	);
	const active = $derived([ingredient.trim(), max].filter(Boolean).length);

	const tiles = $derived(
		shown.map((recipe) => ({
			key: recipe.id,
			href: resolve('/recipes/[id]', { id: String(recipe.id) }),
			icon: recipeIcon(recipe),
			name: recipe.name,
			tag: [
				nl.recipes.count(recipe.ingredientCount),
				recipe.minutes ? nl.shared.minutes(recipe.minutes) : null,
				recipe.linked ? nl.recipes.linked : null
			]
				.filter(Boolean)
				.join(' · ')
		}))
	);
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
	<RecipeSearch bind:value={query} placeholder={nl.recipes.search} {active}>
		<label class="field">
			<span>{nl.shared.ingredient}</span>
			<input
				bind:value={ingredient}
				placeholder={nl.shared.ingredientPlaceholder}
				autocomplete="off"
			/>
		</label>
		<label class="field">
			<span>{nl.shared.time}</span>
			<select bind:value={max}>
				<option value="">{nl.shared.anyTime}</option>
				{#each TIME_FILTERS as t (t)}
					<option value={String(t)}>{nl.shared.maxMinutes(t)}</option>
				{/each}
			</select>
		</label>
		{#if active}
			<div class="actions">
				<button
					type="button"
					class="secondary"
					onclick={() => {
						ingredient = '';
						max = '';
					}}
				>
					{nl.shared.clear}
				</button>
			</div>
		{/if}
	</RecipeSearch>
{/if}

{#if !recipes.length}
	<p class="muted">{nl.recipes.empty}</p>
{:else if !shown.length}
	<p class="muted">{nl.recipes.noMatch}</p>
{:else}
	<RecipeTiles {tiles} />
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
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}

	.new:hover {
		color: var(--c-on-fill);
		background: var(--c-primary-fill-hover);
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

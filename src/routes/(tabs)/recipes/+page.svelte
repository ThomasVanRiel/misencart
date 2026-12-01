<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { useApp } from '#lib/client/view.ts';
	import { t } from '#lib/i18n/index.ts';
	import AccountButton from '#lib/components/AccountButton.svelte';
	import RecipeSearch from '#lib/components/RecipeSearch.svelte';
	import RecipeTiles from '#lib/components/RecipeTiles.svelte';
	import { relativeTime } from '#lib/format.ts';
	import { normalizeName } from '#lib/normalize.ts';
	import { recipeIcon } from '#lib/recipe-icons.ts';
	import {
		isRecipeSort,
		RECIPE_SORTS,
		sortRecipes,
		TIME_FILTERS,
		type RecipeSort
	} from '#lib/recipes.ts';
	import { createIndex } from '#lib/search.ts';
	import { fromIsoDate } from '#lib/week.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const app = useApp();
	const recipes = $derived(app.view().recipes);
	let query = $state('');
	let ingredient = $state('');
	let max = $state('');
	let minStars = $state('');
	/** per device, like a remembered tab: not a filter, so "Wis filters" leaves it */
	let sort = $state<RecipeSort>('usual');
	const SORT_KEY = 'misencart:recipe-sort';

	onMount(() => {
		try {
			const saved = localStorage.getItem(SORT_KEY);
			if (isRecipeSort(saved)) sort = saved;
		} catch {
			// storage unavailable: the usual order
		}
	});

	function pickSort(next: RecipeSort) {
		sort = next;
		try {
			localStorage.setItem(SORT_KEY, next);
		} catch {
			// not remembered on this device
		}
	}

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
		sortRecipes(searched, sort, t.intl).filter(
			(r) =>
				(!ingredientIds || r.itemIds.some((id) => ingredientIds.has(id))) &&
				(!max || (r.minutes !== null && r.minutes <= Number(max))) &&
				(!minStars || (r.stars !== null && r.stars >= Number(minStars)))
		)
	);
	const active = $derived([ingredient.trim(), max, minStars].filter(Boolean).length);

	const tiles = $derived(
		shown.map((recipe) => ({
			key: recipe.id,
			href: resolve('/recipes/[id]', { id: String(recipe.id) }),
			icon: recipeIcon(recipe),
			name: recipe.name,
			stars: recipe.stars,
			tag: [
				t.recipes.count(recipe.ingredientCount),
				recipe.minutes ? t.shared.minutes(recipe.minutes) : null,
				sort === 'lastMade'
					? recipe.lastMade
						? relativeTime(fromIsoDate(recipe.lastMade).toISOString())
						: t.recipes.neverMade
					: null,
				recipe.linked ? t.recipes.linked : null
			]
				.filter(Boolean)
				.join(' · ')
		}))
	);
</script>

<div class="top">
	<h1>{t.recipes.title}</h1>
	<AccountButton name={data.me} />
</div>
<div class="top-actions">
	<a class="paste" href={resolve('/recipes/import')}>{t.add.pasteRecipe}</a>
	<a class="new" href={resolve('/recipes/[id]', { id: 'new' })}>{t.recipes.new}</a>
</div>
<a class="browse" href={resolve('/public')}>{t.shared.browse}</a>

{#if recipes.length}
	<RecipeSearch bind:value={query} placeholder={t.recipes.search} {active}>
		<label class="field">
			<span>{t.shared.ingredient}</span>
			<input
				bind:value={ingredient}
				placeholder={t.shared.ingredientPlaceholder}
				autocomplete="off"
			/>
		</label>
		<label class="field">
			<span>{t.shared.time}</span>
			<select bind:value={max}>
				<option value="">{t.shared.anyTime}</option>
				{#each TIME_FILTERS as minutes (minutes)}
					<option value={String(minutes)}>{t.shared.maxMinutes(minutes)}</option>
				{/each}
			</select>
		</label>
		<label class="field">
			<span>{t.recipes.stars}</span>
			<select bind:value={minStars}>
				<option value="">{t.recipes.anyStars}</option>
				{#each [5, 4, 3, 2, 1] as n (n)}
					<option value={String(n)}>{t.recipes.minStars(n)}</option>
				{/each}
			</select>
		</label>
		<label class="field">
			<span>{t.recipes.sort}</span>
			<select value={sort} onchange={(e) => pickSort(e.currentTarget.value as RecipeSort)}>
				{#each RECIPE_SORTS as option (option)}
					<option value={option}>{t.recipes.sortBy[option]}</option>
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
						minStars = '';
					}}
				>
					{t.shared.clear}
				</button>
			</div>
		{/if}
	</RecipeSearch>
{/if}

{#if !recipes.length}
	<p class="muted">{t.recipes.empty}</p>
{:else if !shown.length}
	<p class="muted">{t.recipes.noMatch}</p>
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

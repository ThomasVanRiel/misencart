<script lang="ts">
	import { resolve } from '$app/paths';
	import AccountButton from '#lib/components/AccountButton.svelte';
	import Gingham from '#lib/components/Gingham.svelte';
	import RecipeSearch from '#lib/components/RecipeSearch.svelte';
	import RecipeTiles from '#lib/components/RecipeTiles.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import { recipeIcon } from '#lib/recipe-icons.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const { ingredient, author, max } = $derived(data.filters);
	const active = $derived([ingredient, author, max].filter(Boolean).length);
	const tiles = $derived(
		data.recipes.map((recipe) => ({
			key: recipe.id,
			href: resolve('/public/[id]', { id: String(recipe.id) }),
			icon: recipeIcon(recipe),
			name: recipe.name,
			tag: [
				nl.recipes.count(recipe.ingredients.length),
				recipe.minutes ? nl.shared.minutes(recipe.minutes) : null,
				recipe.author ? nl.shared.by(recipe.author) : null
			]
				.filter(Boolean)
				.join(' · ')
		}))
	);
</script>

<svelte:head>
	<title>{nl.shared.title}</title>
	<meta name="description" content={nl.shared.intro} />
</svelte:head>

<Gingham />
<main>
	{#if data.signedIn}
		<a class="back" href={resolve('/(tabs)/recipes')}>{nl.shared.back}</a>
	{/if}
	<div class="top">
		<h1>{nl.shared.title}</h1>
		{#if data.signedIn}<AccountButton name={data.me} />{/if}
	</div>
	<p class="intro">{nl.shared.intro}</p>

	{#if data.total}
		<form method="GET" class="form" role="search">
			<RecipeSearch value={data.filters.q} name="q" placeholder={nl.shared.search} {active}>
				<label class="field wide">
					<span>{nl.shared.ingredient}</span>
					<input
						name="ingredient"
						value={data.filters.ingredient}
						placeholder={nl.shared.ingredientPlaceholder}
						autocomplete="off"
					/>
				</label>
				<label class="field">
					<span>{nl.shared.author}</span>
					<select name="author" value={data.filters.author}>
						<option value="">{nl.shared.anyAuthor}</option>
						{#each data.authors as author (author)}
							<option value={author}>{author}</option>
						{/each}
					</select>
				</label>
				<label class="field">
					<span>{nl.shared.time}</span>
					<select name="max" value={data.filters.max}>
						<option value="">{nl.shared.anyTime}</option>
						{#each data.times as t (t)}
							<option value={String(t)}>{nl.shared.maxMinutes(t)}</option>
						{/each}
					</select>
				</label>
				<div class="actions">
					{#if active}<a class="secondary" href={resolve('/public')}>{nl.shared.clear}</a>{/if}
					<button class="primary">{nl.shared.filter}</button>
				</div>
			</RecipeSearch>
		</form>

		<p class="count" aria-live="polite">{nl.shared.count(data.recipes.length)}</p>
		{#if data.recipes.length}
			<RecipeTiles {tiles} />
		{:else}
			<p class="muted">{nl.shared.none}</p>
		{/if}
	{:else}
		<p class="muted">{nl.shared.empty}</p>
	{/if}
</main>

<style>
	main {
		max-width: 720px;
		margin: 0 auto;
		padding: 18px var(--gutter) 40px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}

	.form {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		align-self: flex-start;
		min-height: var(--touch);
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
	}

	.intro,
	.muted,
	.count {
		margin: 0;
		font-size: 14px;
		color: var(--c-muted);
	}
</style>

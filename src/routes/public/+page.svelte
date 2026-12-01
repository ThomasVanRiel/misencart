<script lang="ts">
	import { resolve } from '$app/paths';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const filtered = $derived(Object.values(data.filters).some(Boolean));
</script>

<svelte:head>
	<title>{nl.shared.title}</title>
	<meta name="description" content={nl.shared.intro} />
</svelte:head>

<main>
	{#if data.signedIn}
		<a class="back" href={resolve('/(tabs)/recipes')}>{nl.shared.back}</a>
	{/if}
	<h1>{nl.shared.title}</h1>
	<p class="intro">{nl.shared.intro}</p>

	{#if data.total}
		<form method="GET" class="filters" role="search">
			<label class="field wide">
				<span>{nl.shared.search}</span>
				<input type="search" name="q" value={data.filters.q} autocomplete="off" />
			</label>
			<label class="field">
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
				<button class="primary">{nl.shared.filter}</button>
				{#if filtered}<a href={resolve('/public')}>{nl.shared.clear}</a>{/if}
			</div>
		</form>

		<p class="count" aria-live="polite">{nl.shared.count(data.recipes.length)}</p>
		{#if data.recipes.length}
			<ul class="list">
				{#each data.recipes as recipe (recipe.id)}
					<li>
						<a class="card" href={resolve('/public/[id]', { id: String(recipe.id) })}>
							<span class="name">{recipe.name}</span>
							<span class="meta">
								{[
									recipe.author ? nl.shared.by(recipe.author) : null,
									recipe.minutes ? nl.shared.minutes(recipe.minutes) : null,
									recipe.servings ? nl.shared.servings(recipe.servings) : null
								]
									.filter(Boolean)
									.join(' · ')}
							</span>
							{#if recipe.components.length}
								<span class="parts">{nl.shared.contains} {recipe.components.join(', ')}</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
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
		padding: 12px var(--gutter) 40px;
		display: flex;
		flex-direction: column;
		gap: 12px;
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

	.filters {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		padding: 14px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
	}

	.wide,
	.actions {
		grid-column: 1 / -1;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		font-size: 13px;
		font-weight: 600;
	}

	.field input,
	.field select {
		width: 100%;
		height: var(--touch);
		padding: 0 12px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 16px;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	.actions a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		font-size: 14px;
		font-weight: 500;
	}

	.primary {
		height: var(--touch);
		padding: 0 20px;
		border: 0;
		border-radius: var(--radius);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	.list {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 8px;
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-height: 72px;
		padding: 12px 14px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
		color: var(--c-ink);
		text-decoration: none;
	}

	.card:hover {
		border-color: var(--c-primary);
	}

	.name {
		font-size: 16px;
		font-weight: 600;
	}

	.meta,
	.parts {
		font-size: 13px;
		color: var(--c-muted);
	}
</style>

<script lang="ts">
	import { resolve } from '$app/paths';
	import AccountButton from '#lib/components/AccountButton.svelte';
	import Gingham from '#lib/components/Gingham.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const filtered = $derived(Object.values(data.filters).some(Boolean));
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
			<label class="search">
				<span class="visually-hidden">{nl.shared.search}</span>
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
				<input
					type="search"
					name="q"
					value={data.filters.q}
					placeholder={nl.shared.search}
					autocomplete="off"
				/>
			</label>
			<div class="filters">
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
					{#if filtered}<a class="secondary" href={resolve('/public')}>{nl.shared.clear}</a>{/if}
					<button class="primary">{nl.shared.filter}</button>
				</div>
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
		gap: 10px;
	}

	/* the same search box as on Recepten */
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
		font-weight: 400;
	}

	/* the same pair of buttons as "Recept plakken" / "Nieuw recept" */
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.secondary,
	.primary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: var(--touch);
		padding: 0 14px;
		border-radius: var(--radius);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.secondary {
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
	}

	.primary {
		grid-column: 2;
		border: 0;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.primary:hover {
		background: var(--c-primary-fill-hover);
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

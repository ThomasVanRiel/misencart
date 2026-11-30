<!--
	Add a meal to a day: one of your recipes, or free text ("Pizza-avond", "Restjes").
	With `linkFor`: pick the recipe for an existing free-text meal (recipes only).
-->
<script lang="ts">
	import { nl } from '#lib/i18n/nl.ts';
	import { createIndex } from '#lib/search.ts';
	import type { RecipeSummary } from '#lib/types.ts';
	import { dayLong, type IsoDate } from '#lib/week.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		date: IsoDate | undefined;
		recipes: RecipeSummary[];
		/** the free-text meal to choose a recipe for; its title starts the search */
		linkFor?: string;
		onclose: () => void;
		onadd: (meal: { recipeId: number } | { title: string }) => void;
	}

	let { open, date, recipes, linkFor, onclose, onadd }: Props = $props();
	let query = $state('');
	let field: HTMLInputElement | undefined = $state();

	const index = $derived(createIndex(recipes.map((r) => ({ ...r, aliases: [] }))));
	const top = $derived(
		[...recipes].sort((a, b) => b.freq - a.freq || a.name.localeCompare(b.name, 'nl')).slice(0, 8)
	);
	const found = $derived(query.trim() ? index.search(query, 8).map((r) => r.item) : top);
	// choosing a recipe for a meal: nothing like its title yet → show the usual ones
	const shown = $derived(linkFor && !found.length ? top : found);
	const exact = $derived(index.exact(query));

	$effect(() => {
		if (open) {
			query = linkFor ?? '';
			field?.focus();
		} else query = '';
	});

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		if (exact) onadd({ recipeId: exact.id });
		else if (query.trim() && shown[0] && index.search(query, 1)[0]?.kind !== 'subsequence')
			onadd({ recipeId: shown[0].id });
		else if (query.trim() && !linkFor) onadd({ title: query.trim() });
	}
</script>

<Sheet {open} {onclose} labelledby="add-meal-title">
	<div class="content">
		<header>
			<div>
				<h1 id="add-meal-title">
					{linkFor ? nl.week.addSheet.linkTitle : nl.week.addSheet.title}
				</h1>
				{#if linkFor}<p class="sub">{nl.week.addSheet.linkSub(linkFor)}</p>
				{:else if date}<p class="sub">{dayLong(date)}</p>{/if}
			</div>
			<button type="button" class="link" onclick={onclose}>{nl.sheet.close}</button>
		</header>

		<label class="search">
			<span class="visually-hidden">{nl.week.addSheet.search}</span>
			<input
				bind:this={field}
				bind:value={query}
				{onkeydown}
				placeholder={nl.week.addSheet.search}
				autocomplete="off"
				enterkeyhint="done"
			/>
		</label>

		<ul class="box" aria-label={nl.week.addSheet.recipes}>
			{#each shown as recipe (recipe.id)}
				<li>
					<button type="button" onclick={() => onadd({ recipeId: recipe.id })}>
						<span class="tag">{nl.add.tagRecipeCount(recipe.ingredientCount)}</span>
						{recipe.name}
					</button>
				</li>
			{/each}
			{#if query.trim() && !exact && !linkFor}
				<li>
					<button type="button" class="free" onclick={() => onadd({ title: query.trim() })}>
						{nl.week.addSheet.freeText(query.trim())}
					</button>
				</li>
			{/if}
		</ul>
	</div>
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 12px var(--gutter) 20px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
	}

	.sub {
		margin: 2px 0 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	.link {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.search input {
		width: 100%;
		height: 48px;
		padding: 0 14px;
		border: 2px solid var(--c-primary);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		outline: 0;
	}

	.box {
		margin: 0;
		padding: 0;
		list-style: none;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	.box:empty {
		display: none;
	}

	li {
		border-bottom: 1px solid var(--c-border);
	}

	li:last-child {
		border-bottom: 0;
	}

	li button {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		width: 100%;
		min-height: 52px;
		padding: 8px 14px;
		border: 0;
		background: none;
		text-align: left;
		font-size: 15px;
		font-weight: 500;
		cursor: pointer;
	}

	.tag {
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--c-muted);
	}

	.free {
		justify-content: center;
		color: var(--c-primary-dark);
	}
</style>

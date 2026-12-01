<!--
	Large-screen library (left column of the week): recipes and products to drag onto a day or
	onto the list. The + button does the same without dragging. The search field works like the
	add sheet: Enter puts the top product (or a new one, or every line of a pasted list) on the list.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { libraryDrag, type Dragged } from '#lib/client/drag.svelte.ts';
	import { useApp } from '#lib/client/view.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { recipeIcon, type RecipeIcon as RecipeIconKey } from '#lib/recipe-icons.ts';
	import RecipeIcon from './RecipeIcon.svelte';
	import { parseInput } from '#lib/parse.ts';
	import { confidentMatch, createIndex } from '#lib/search.ts';
	import type { CatalogItem, RecipeSummary } from '#lib/types.ts';

	interface Props {
		/** "Al even niet gemaakt" from the week view */
		suggestions: { recipeId: number; name: string; weeks: number }[];
		/** + on a recipe: plan it on the first free day */
		onplan: (recipeId: number) => void;
	}

	let { suggestions, onplan }: Props = $props();
	const app = useApp();
	const view = $derived(app.view());
	let query = $state('');

	const itemIndex = $derived(createIndex(view.catalog));
	const recipeIndex = $derived(createIndex(view.recipes.map((r) => ({ ...r, aliases: [] }))));
	const lines = $derived(parseInput(query));
	const line = $derived(lines.length === 1 ? lines[0] : undefined);

	const byUse = <T extends { freq: number; lastAddedAt: string | null; name: string }>(
		a: T,
		b: T
	) =>
		b.freq - a.freq ||
		(b.lastAddedAt ?? '').localeCompare(a.lastAddedAt ?? '') ||
		a.name.localeCompare(b.name, 'nl');

	const suggested = $derived(
		suggestions
			.map((s) => view.recipes.find((r) => r.id === s.recipeId))
			.filter((r): r is RecipeSummary => !!r)
	);
	const recipes = $derived(
		line
			? line.qty.length
				? []
				: recipeIndex.search(line.name, 5).map((r) => r.item)
			: [...view.recipes]
					.sort(byUse)
					.filter((r) => !suggested.includes(r))
					.slice(0, 8)
	);
	const itemResults = $derived(line ? itemIndex.search(line.name, 8) : []);
	const products = $derived(
		line ? itemResults.map((r) => r.item) : [...view.catalog].sort(byUse).slice(0, 12)
	);

	function addItem(item: { id: number; name: string }) {
		app.add([{ item, line: { name: item.name, qty: [] } }]);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && query) {
			event.preventDefault();
			query = '';
			return;
		}
		if (event.key !== 'Enter' || event.isComposing || !lines.length) return;
		event.preventDefault();
		if (line) {
			const top = itemIndex.exact(line.name)
				? { item: itemIndex.exact(line.name)!, kind: 'exact' as const }
				: itemResults[0];
			app.add([
				top
					? {
							item: { id: top.item.id, name: top.item.name },
							line,
							search: top.kind === 'exact' ? undefined : { query: line.name, kind: top.kind }
						}
					: { item: { name: line.name }, line }
			]);
		} else {
			app.add(
				lines.map((l) => {
					const match =
						itemIndex.exact(l.name) ?? confidentMatch(itemIndex.search(l.name, 3))?.item;
					return { item: match ? { id: match.id, name: match.name } : { name: l.name }, line: l };
				})
			);
		}
		query = '';
	}

	const recipeTag = (r: RecipeSummary) =>
		[
			nl.desk.tagRecipe(r.ingredientCount),
			r.minutes ? nl.shared.minutes(r.minutes) : null,
			r.linked ? nl.recipes.linked : null
		]
			.filter(Boolean)
			.join(' · ');
</script>

{#snippet row(
	dragged: Dragged,
	tag: string,
	onadd: () => void,
	addLabel: string,
	icon?: RecipeIconKey
)}
	<li
		class="lib"
		class:dragging={libraryDrag.item?.kind === dragged.kind && libraryDrag.item.id === dragged.id}
		draggable="true"
		ondragstart={(e) => libraryDrag.start(e, dragged)}
		ondragend={() => libraryDrag.end()}
	>
		{#if icon}<RecipeIcon {icon} size={22} />{/if}
		<span class="name">
			<span class="tag">{tag}</span>
			<span>{dragged.name}</span>
		</span>
		<button type="button" class="plus" aria-label={addLabel} onclick={onadd}>+</button>
	</li>
{/snippet}

{#snippet recipeRow(r: RecipeSummary)}
	{@render row(
		{ kind: 'recipe', id: r.id, name: r.name },
		recipeTag(r),
		() => onplan(r.id),
		nl.desk.planRecipe(r.name),
		recipeIcon(r)
	)}
{/snippet}

{#snippet itemRow(item: CatalogItem)}
	{@render row(
		{ kind: 'item', id: item.id, name: item.name },
		nl.desk.tagProduct,
		() => addItem(item),
		nl.desk.addItem(item.name)
	)}
{/snippet}

<h2 class="h">{nl.desk.library}</h2>
<label class="search">
	<span class="visually-hidden">{nl.desk.searchLabel}</span>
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
		id="desk-search"
		type="search"
		bind:value={query}
		{onkeydown}
		placeholder={nl.desk.searchPlaceholder}
		autocomplete="off"
		spellcheck="false"
	/>
</label>
<p class="hint">{query.trim() ? nl.desk.enterHint : nl.desk.dragHint}</p>

{#if lines.length > 1}
	<p class="hint">{nl.desk.addLines(lines.length)}</p>
{:else}
	{#if !line && suggested.length}
		<h3 class="tag-h">{nl.week.suggestions}</h3>
		<ul>
			{#each suggested as r (r.id)}{@render recipeRow(r)}{/each}
		</ul>
	{/if}
	{#if recipes.length}
		<h3 class="tag-h">{nl.recipes.title}</h3>
		<ul>
			{#each recipes as r (r.id)}{@render recipeRow(r)}{/each}
		</ul>
	{/if}
	{#if products.length}
		<h3 class="tag-h">{line ? nl.desk.products : nl.desk.frequent}</h3>
		<ul>
			{#each products as item (item.id)}{@render itemRow(item)}{/each}
		</ul>
	{/if}
	{#if line && !recipes.length && !products.length}
		<p class="hint">{nl.desk.addNew(line.name)}</p>
	{/if}
{/if}

<div class="foot">
	<a href={resolve('/recipes/import')}>{nl.add.pasteRecipe}</a>
	<a href={resolve('/recipes/[id]', { id: 'new' })}>{nl.recipes.new}</a>
</div>

<style>
	.h {
		font-size: 22px;
	}

	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		height: var(--touch);
		padding: 0 12px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-muted);
	}

	.search:focus-within {
		border: 2px solid var(--c-primary);
		padding: 0 11px;
	}

	input {
		flex: 1;
		min-width: 0;
		border: 0;
		outline: 0;
		background: none;
		font-size: 14px;
		color: var(--c-ink);
	}

	.hint {
		margin: -4px 0 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.tag-h,
	.tag {
		font-family: var(--font-body);
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--c-muted);
	}

	.tag-h {
		margin: 6px 0 -4px;
	}

	ul {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.lib {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--touch);
		padding: 4px 6px 4px 10px;
		border: 1px solid var(--c-border);
		border-radius: 10px;
		background: var(--c-surface);
		cursor: grab;
	}

	.lib:hover {
		border-color: var(--c-border-strong);
	}

	.lib.dragging {
		border: 2px dashed var(--c-primary);
		background: var(--c-primary-tint);
	}

	.name {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		font-size: 14px;
		font-weight: 500;
	}

	.plus {
		position: relative;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 16px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-primary-dark);
		font-size: 18px;
		font-weight: 600;
		line-height: 1;
		cursor: pointer;
	}

	/* 44 px hit area */
	.plus::after {
		content: '';
		position: absolute;
		inset: -6px;
	}

	.plus:hover {
		background: var(--c-primary-tint);
	}

	.foot {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: auto;
		padding-top: 8px;
	}

	.foot a {
		display: flex;
		align-items: center;
		justify-content: center;
		height: var(--touch);
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}
</style>

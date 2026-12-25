<!--
	Snel toevoegen: fuzzy search over products and recipes, amounts, multi-add and pasted lists.
	Enter adds the highlighted top result (or creates a new product) and clears the field.
	Picking a recipe asks for an optional day on the menu (PlanDaySheet), then opens the check screen.
-->
<script lang="ts">
	import { href } from '#lib/href.ts';
	import { relativeTime, segments } from '#lib/format.ts';
	import { t } from '#lib/i18n/index.ts';
	import { parseInput } from '#lib/parse.ts';
	import { formatQty, mergeQty } from '#lib/quantity.ts';
	import { confidentMatch, createIndex, didYouMean, type SearchResult } from '#lib/search.ts';
	import type { AddRequest, CatalogItem, ListView, RecipeSummary } from '#lib/types.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		onclose: () => void;
		view: ListView;
		listId: number;
		/** add one or more products; the sheet stays open for the next entry */
		onadd: (requests: AddRequest[]) => void;
		/** a recipe was picked: ask for a day, then go to the check screen */
		onplan: (recipeId: number) => void;
	}

	type Result =
		| { kind: 'item'; r: SearchResult<CatalogItem> }
		| { kind: 'recipe'; r: SearchResult<RecipeSummary & { aliases: string[] }> };

	let { open, onclose, view, listId, onadd, onplan }: Props = $props();
	let query = $state('');
	let filter = $state<'all' | 'recipes' | 'products'>('all');
	let field: HTMLTextAreaElement | undefined = $state();

	const index = $derived(createIndex(view.catalog));
	const recipeIndex = $derived(createIndex(view.recipes.map((r) => ({ ...r, aliases: [] }))));
	const lines = $derived(parseInput(query));
	const line = $derived(lines.length === 1 ? lines[0] : undefined);
	const itemResults = $derived(line ? index.search(line.name, 6) : []);
	const results = $derived<Result[]>(
		line
			? [
					...itemResults.map((r) => ({ kind: 'item' as const, r })),
					// amounts make no sense for recipes ("2 tacos" is a product search)
					...(line.qty.length ? [] : recipeIndex.search(line.name, 3)).map((r) => ({
						kind: 'recipe' as const,
						r
					}))
				]
					.sort((a, b) => b.r.score - a.r.score)
					.slice(0, 6)
			: []
	);
	const exact = $derived(line ? index.exact(line.name) : undefined);
	const suggestion = $derived(line && !exact ? didYouMean(itemResults) : undefined);
	const byUse = <T extends { freq: number; lastAddedAt: string | null; name: string }>(
		a: T,
		b: T
	) =>
		b.freq - a.freq ||
		(b.lastAddedAt ?? '').localeCompare(a.lastAddedAt ?? '') ||
		a.name.localeCompare(b.name, 'nl');
	const library = $derived([
		...(filter === 'products' ? [] : [...view.recipes].sort(byUse).slice(0, 6)).map((r) => ({
			kind: 'recipe' as const,
			r
		})),
		...(filter === 'recipes' ? [] : [...view.catalog].sort(byUse).slice(0, 8)).map((r) => ({
			kind: 'item' as const,
			r
		}))
	]);

	/** What each line of a multi-add resolves to. */
	const plan = $derived(
		lines.length > 1
			? lines.map((l) => {
					const match = index.exact(l.name) ?? confidentMatch(index.search(l.name, 3))?.item;
					return { line: l, match };
				})
			: []
	);

	$effect(() => {
		if (open) field?.focus();
		else query = '';
	});

	function openEntry(itemId: number) {
		return view.entries.find((e) => e.listId === listId && e.itemId === itemId);
	}

	function stateLine(item: CatalogItem): string {
		const entry = openEntry(item.id);
		if (entry) {
			const from = formatQty(entry.qty);
			const to = formatQty(mergeQty(entry.qty, line?.qty ?? []));
			return from && to !== from
				? t.add.onListWillBe(from, to)
				: t.add.onList + (from ? ` ${from}` : '');
		}
		const parts = [
			!line?.qty.length && item.usualQty ? t.add.usual(formatQty(item.usualQty)) : '',
			item.lastAddedAt ? t.add.lastAdded(relativeTime(item.lastAddedAt)) : ''
		];
		return parts.filter(Boolean).join(' · ');
	}

	function done(requests: AddRequest[]) {
		onadd(requests);
		query = '';
		field?.focus();
	}

	function choose(result: Result) {
		if (!line) return;
		if (result.kind === 'recipe') {
			onplan(result.r.item.id);
			return;
		}
		const r = result.r;
		const search = r.kind === 'exact' ? undefined : { query: line.name, kind: r.kind };
		done([{ item: { id: r.item.id, name: r.item.name }, line, search }]);
	}

	function addSuggestion(item: CatalogItem) {
		if (!line) return;
		done([
			{
				item: { id: item.id, name: item.name },
				line,
				search: { query: line.name, kind: 'suggested' }
			}
		]);
	}

	function addNew() {
		if (!line) return;
		done([{ item: { name: line.name }, line }]);
	}

	function addAll() {
		done(
			plan.map(({ line: l, match }) => ({
				item: match ? { id: match.id, name: match.name } : { name: l.name },
				line: l
			}))
		);
	}

	function addFromLibrary(item: CatalogItem) {
		done([{ item: { id: item.id, name: item.name }, line: { name: item.name, qty: [] } }]);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		if (plan.length) addAll();
		else if (results[0]) choose(results[0]);
		else if (line) addNew();
	}

	function tag(result: Result, top: boolean): string {
		if (result.kind === 'recipe') return t.add.tagRecipe;
		return top ? t.add.tagProductEnter : t.add.tagProduct;
	}
</script>

{#snippet createRow()}
	{#if line && !exact}
		<li class="res create">
			<span class="t">
				<button type="button" class="create-btn" onclick={addNew}>
					{t.add.createNew(line.name)}
				</button>
				{#if suggestion}
					<span class="s">
						<button type="button" class="inline" onclick={() => addSuggestion(suggestion)}>
							{t.add.didYouMean(suggestion.name)}
						</button>
						{t.add.alreadyExists}
					</span>
				{/if}
			</span>
		</li>
	{/if}
{/snippet}

<Sheet {open} {onclose} labelledby="add-sheet-title">
	<div class="content">
		<header>
			<h1 id="add-sheet-title">{t.add.title}</h1>
			<button type="button" class="link" onclick={onclose}>{t.add.done}</button>
		</header>

		<label class="search">
			<span class="visually-hidden">{t.add.searchLabel}</span>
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
			<textarea
				bind:this={field}
				bind:value={query}
				{onkeydown}
				rows="1"
				enterkeyhint="enter"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"></textarea>
		</label>

		{#if plan.length}
			<div class="box" role="group" aria-label={t.add.results}>
				<ul>
					{#each plan as { line: l, match }, i (i)}
						<li class="res">
							<span class="t">
								<span>
									{match?.name ?? l.name}{#if l.qty.length}&nbsp;<b>{formatQty(l.qty)}</b>{/if}
								</span>
								{#if !match}<span class="s">{t.add.isNew}</span>{/if}
							</span>
						</li>
					{/each}
				</ul>
				<button type="button" class="primary" onclick={addAll}>
					{t.add.addMany(plan.length)}
				</button>
			</div>
		{:else if line}
			<div class="box">
				<ul aria-label={t.add.results}>
					{#each results as result, i (`${result.kind}-${result.r.item.id}`)}
						<li class="res" class:top={i === 0}>
							<span class="t">
								<span class="tag">{tag(result, i === 0)}</span>
								<!-- prettier-ignore -->
								<span class="name">{#each segments(result.r.item.name, result.r.highlight) as seg, j (j)}{#if seg.hit}<b>{seg.text}</b>{:else}{seg.text}{/if}{/each}{#if result.kind === 'item' && line.qty.length}&nbsp;{formatQty(line.qty)}{/if}</span>
								{#if result.r.viaAlias}<span class="s">“{result.r.matched}”</span>{/if}
								{#if result.kind === 'item'}
									{@const sub = stateLine(result.r.item)}
									{#if sub}<span class="s">{sub}</span>{/if}
								{:else}
									<span class="s">{t.add.recipeSub(result.r.item.ingredientCount)}</span>
								{/if}
							</span>
							<button
								type="button"
								class="add"
								aria-label={t.add.addLabel(result.r.item.name)}
								onclick={() => choose(result)}
							>
								{t.add.addButton}
							</button>
						</li>
						<!-- right under the top result: further down, the iPhone keyboard hides it -->
						{#if i === 0}{@render createRow()}{/if}
					{/each}
					{#if !results.length}{@render createRow()}{/if}
				</ul>
			</div>
		{/if}

		<p class="hint">{t.add.hint}</p>

		{#if !query.trim()}
			<section class="library">
				<h2>{t.add.library}</h2>
				<div class="filters" role="group" aria-label={t.add.library}>
					{#each [['all', t.add.filterAll], ['recipes', t.add.filterRecipes], ['products', t.add.filterProducts]] as const as [value, label] (value)}
						<button
							type="button"
							class="f"
							aria-pressed={filter === value}
							onclick={() => (filter = value)}
						>
							{label}
						</button>
					{/each}
				</div>
				<div class="grid">
					{#each library as entry (`${entry.kind}-${entry.r.id}`)}
						{#if entry.kind === 'recipe'}
							<button
								type="button"
								class="tile"
								aria-label={t.add.addLabel(entry.r.name)}
								onclick={() => onplan(entry.r.id)}
							>
								<span class="tag">{t.add.tagRecipeCount(entry.r.ingredientCount)}</span>{entry.r
									.name}
							</button>
						{:else}
							<button
								type="button"
								class="tile"
								aria-label={t.add.addLabel(entry.r.name)}
								onclick={() => addFromLibrary(entry.r)}
							>
								<span class="tag">{t.add.tagProduct}</span>{entry.r.name}
							</button>
						{/if}
					{/each}
				</div>
			</section>
		{/if}
	</div>

	<div class="actions">
		<a class="secondary" href={href('/recipes/[id]', { id: 'new' })}>{t.add.newRecipe}</a>
		<a class="secondary" href={href('/recipes/import')}>{t.add.pasteRecipe}</a>
	</div>
</Sheet>

<style>
	.content {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 12px var(--gutter) 20px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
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

	.search {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		min-height: 48px;
		padding: 0 14px;
		background: var(--c-surface);
		border: 2px solid var(--c-primary);
		border-radius: var(--radius);
		color: var(--c-muted);
	}

	.search svg {
		flex: none;
		margin-top: 13px;
	}

	textarea {
		flex: 1;
		min-width: 0;
		min-height: 44px;
		max-height: 160px;
		padding: 11px 0;
		border: 0;
		outline: 0;
		resize: none;
		background: none;
		color: var(--c-ink);
		font-size: 16px; /* ≥16px stops iOS zooming on focus */
		line-height: 22px;
		field-sizing: content;
	}

	.box {
		background: var(--c-surface);
		border-radius: var(--radius-lg);
		border: 1px solid var(--c-border);
		overflow: hidden;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.res {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 56px;
		padding: 6px 14px;
		border-bottom: 1px solid var(--c-border);
	}

	.res:last-child {
		border-bottom: 0;
	}

	.res.top {
		background: var(--c-primary-tint);
	}

	.t {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 1px;
		font-size: 15px;
		min-width: 0;
	}

	.t b {
		font-weight: 600;
	}

	.s {
		font-size: 12px;
		color: var(--c-muted);
	}

	.tag {
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--c-muted);
	}

	.add {
		flex: none;
		height: 34px;
		min-width: var(--touch);
		padding: 0 12px;
		border-radius: 17px;
		border: 1px solid var(--c-primary);
		background: var(--c-surface);
		color: var(--c-primary-dark);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
		position: relative;
	}

	/* 44 px hit area around the 34 px pill */
	.add::after {
		content: '';
		position: absolute;
		inset: -5px 0;
	}

	.create {
		min-height: 46px;
	}

	.create-btn {
		min-height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 15px;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
	}

	.inline {
		min-height: 32px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 12px;
		font-weight: 600;
		text-decoration: underline;
		cursor: pointer;
	}

	.primary {
		display: block;
		width: calc(100% - 28px);
		height: 48px;
		margin: 10px 14px 14px;
		border: 0;
		border-radius: var(--radius);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	.hint {
		margin: -6px 0 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.library {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.library h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.f {
		height: 36px;
		padding: 0 12px;
		border-radius: 18px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	.f[aria-pressed='true'] {
		background: var(--c-inverse);
		border-color: var(--c-ink);
		color: var(--c-on-inverse);
	}

	.actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
		padding: 0 var(--gutter) 20px;
	}

	.secondary {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 48px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}

	.tile {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: space-between;
		gap: 4px;
		height: 68px;
		padding: 10px 12px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border);
		background: var(--c-surface);
		text-align: left;
		font-size: 15px;
		font-weight: 500;
		cursor: pointer;
	}
</style>

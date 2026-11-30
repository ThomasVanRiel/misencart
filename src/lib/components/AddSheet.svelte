<!--
	Snel toevoegen: fuzzy search, amounts, multi-add and pasted lists.
	Enter adds the highlighted top result (or creates a new product) and clears the field.
-->
<script lang="ts">
	import { relativeTime, segments } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { parseInput } from '#lib/parse.ts';
	import { formatQty, mergeQty } from '#lib/quantity.ts';
	import { confidentMatch, createIndex, didYouMean, type SearchResult } from '#lib/search.ts';
	import type { AddRequest, CatalogItem, ListView } from '#lib/types.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		onclose: () => void;
		view: ListView;
		listId: number;
		/** add one or more products; the sheet stays open for the next entry */
		onadd: (requests: AddRequest[]) => void;
	}

	let { open, onclose, view, listId, onadd }: Props = $props();
	let query = $state('');
	let field: HTMLTextAreaElement | undefined = $state();

	const index = $derived(createIndex(view.catalog));
	const lines = $derived(parseInput(query));
	const line = $derived(lines.length === 1 ? lines[0] : undefined);
	const results = $derived(line ? index.search(line.name, 6) : []);
	const exact = $derived(line ? index.exact(line.name) : undefined);
	const suggestion = $derived(line && !exact ? didYouMean(results) : undefined);
	const library = $derived(
		[...view.catalog]
			.sort(
				(a, b) =>
					b.freq - a.freq ||
					(b.lastAddedAt ?? '').localeCompare(a.lastAddedAt ?? '') ||
					a.name.localeCompare(b.name, 'nl')
			)
			.slice(0, 8)
	);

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
				? nl.add.onListWillBe(from, to)
				: nl.add.onList + (from ? ` ${from}` : '');
		}
		return item.lastAddedAt ? nl.add.lastAdded(relativeTime(item.lastAddedAt)) : '';
	}

	function done(requests: AddRequest[]) {
		onadd(requests);
		query = '';
		field?.focus();
	}

	function addResult(result: SearchResult<CatalogItem>) {
		if (!line) return;
		const search = result.kind === 'exact' ? undefined : { query: line.name, kind: result.kind };
		done([{ item: { id: result.item.id, name: result.item.name }, line, search }]);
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
		else if (results[0]) addResult(results[0]);
		else if (line) addNew();
	}
</script>

<Sheet {open} {onclose} labelledby="add-sheet-title">
	<div class="content">
		<header>
			<h1 id="add-sheet-title">{nl.add.title}</h1>
			<button type="button" class="link" onclick={onclose}>{nl.add.done}</button>
		</header>

		<label class="search">
			<span class="visually-hidden">{nl.add.searchLabel}</span>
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
			<div class="box" role="group" aria-label={nl.add.results}>
				<ul>
					{#each plan as { line: l, match }, i (i)}
						<li class="res">
							<span class="t">
								<span>
									{match?.name ?? l.name}{#if l.qty.length}&nbsp;<b>{formatQty(l.qty)}</b>{/if}
								</span>
								{#if !match}<span class="s">{nl.add.isNew}</span>{/if}
							</span>
						</li>
					{/each}
				</ul>
				<button type="button" class="primary" onclick={addAll}>
					{nl.add.addMany(plan.length)}
				</button>
			</div>
		{:else if line}
			<div class="box">
				<ul aria-label={nl.add.results}>
					{#each results as result, i (result.item.id)}
						{@const sub = stateLine(result.item)}
						<li class="res" class:top={i === 0}>
							<span class="t">
								<span class="tag">{i === 0 ? nl.add.tagProductEnter : nl.add.tagProduct}</span>
								<span>
									{#each segments(result.item.name, result.highlight) as seg, j (j)}{#if seg.hit}<b>
												{seg.text}
											</b>{:else}{seg.text}{/if}{/each}{#if line.qty.length}&nbsp;{formatQty(
											line.qty
										)}{/if}
								</span>
								{#if result.viaAlias}<span class="s">“{result.matched}”</span>{/if}
								{#if sub}<span class="s">{sub}</span>{/if}
							</span>
							<button
								type="button"
								class="add"
								aria-label={nl.add.addLabel(result.item.name)}
								onclick={() => addResult(result)}
							>
								{nl.add.addButton}
							</button>
						</li>
					{/each}
					{#if !exact}
						<li class="res create">
							<span class="t">
								<button type="button" class="create-btn" onclick={addNew}>
									{nl.add.createNew(line.name)}
								</button>
								{#if suggestion}
									<span class="s">
										<button type="button" class="inline" onclick={() => addSuggestion(suggestion)}>
											{nl.add.didYouMean(suggestion.name)}
										</button>
										{nl.add.alreadyExists}
									</span>
								{/if}
							</span>
						</li>
					{/if}
				</ul>
			</div>
		{/if}

		<p class="hint">{nl.add.hint}</p>

		{#if !query.trim() && library.length}
			<section class="library">
				<h2>{nl.add.library}</h2>
				<div class="grid">
					{#each library as item (item.id)}
						<button
							type="button"
							class="tile"
							aria-label={nl.add.addLabel(item.name)}
							onclick={() => addFromLibrary(item)}
						>
							<span class="tag">{nl.add.tagProduct}</span>{item.name}
						</button>
					{/each}
				</div>
			</section>
		{/if}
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
		background: var(--c-primary);
		color: #fff;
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

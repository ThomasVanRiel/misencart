<!--
	Pick a product's category: one row of chips (scrolls sideways on touch, wraps with a mouse), "Geen", and "+ Nieuw" to add
	one on the spot. Picking here is the family's choice: assistants leave it alone.
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import type { CategoryView } from '#lib/types.ts';

	interface Props {
		categories: CategoryView[];
		value: number | null;
		onpick: (categoryId: number | null) => void;
		oncreate: (name: string) => void;
	}

	let { categories, value, onpick, oncreate }: Props = $props();
	let adding = $state(false);
	let name = $state('');
	const labelId = $props.id();
	let row = $state<HTMLDivElement>();

	// the picked chip in view (the row scrolls sideways); again once the sheet has laid it out
	$effect(() => {
		void value;
		if (!row) return;
		const el = row;
		const center = () => {
			const chip = el.querySelector<HTMLElement>('[aria-checked="true"]');
			if (chip) el.scrollLeft = chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2;
		};
		center();
		const observer = new ResizeObserver(center);
		observer.observe(el);
		return () => observer.disconnect();
	});

	function create(event: SubmitEvent) {
		event.preventDefault();
		const clean = name.trim();
		if (!clean) return;
		const existing = categories.find((c) => c.name.toLowerCase() === clean.toLowerCase());
		if (existing) onpick(existing.id);
		else oncreate(clean);
		name = '';
		adding = false;
	}
</script>

<div class="picker">
	<span class="label" id={labelId}>{t.categories.label}</span>
	<div class="chips" role="radiogroup" aria-labelledby={labelId} bind:this={row}>
		{#each categories as c (c.id)}
			<button
				type="button"
				role="radio"
				class="chip"
				aria-checked={value === c.id}
				style:--hue={c.hue}
				onclick={() => onpick(c.id)}
			>
				<span class="dot" aria-hidden="true"></span>{c.name}
			</button>
		{/each}
		<button
			type="button"
			role="radio"
			class="chip plain"
			aria-checked={value === null}
			onclick={() => onpick(null)}
		>
			{t.categories.none}
		</button>
		<button
			type="button"
			class="chip plain"
			aria-expanded={adding}
			onclick={() => (adding = !adding)}
		>
			{t.categories.new}
		</button>
	</div>
	{#if adding}
		<form class="inline" onsubmit={create}>
			<label class="visually-hidden" for="{labelId}-new">{t.categories.newName}</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				id="{labelId}-new"
				bind:value={name}
				placeholder={t.categories.newName}
				maxlength="30"
				autocomplete="off"
				autofocus
			/>
			<button class="small">{t.categories.add}</button>
		</form>
	{/if}
</div>

<style>
	.picker {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}

	.label {
		font-size: 13px;
		font-weight: 600;
	}

	.chips {
		position: relative;
		display: flex;
		gap: 6px;
		overflow-x: auto;
		margin: 0 calc(-1 * var(--gutter));
		padding: 0 var(--gutter) 2px;
		scrollbar-width: none;
	}

	/* a mouse can't swipe a row sideways: show every chip, wrapped */
	@media (hover: hover) and (pointer: fine) {
		.chips {
			flex-wrap: wrap;
			overflow-x: visible;
			margin: 0;
			padding: 0;
		}
	}

	.chip {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: var(--touch);
		padding: 0 12px;
		border-radius: 22px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 14px;
		cursor: pointer;
	}

	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: hsl(var(--hue) var(--cat-s) var(--cat-ink-l));
	}

	.chip[aria-checked='true'] {
		border-color: hsl(var(--hue, 0) var(--cat-s) var(--cat-ink-l));
		background: hsl(var(--hue, 0) var(--cat-s) var(--cat-bg-l));
		color: hsl(var(--hue, 0) var(--cat-s) var(--cat-ink-l));
		font-weight: 600;
	}

	.plain {
		color: var(--c-muted);
	}

	.plain[aria-checked='true'] {
		border-color: var(--c-control);
		background: var(--c-border);
		color: var(--c-ink);
	}

	.inline {
		display: flex;
		gap: 8px;
	}

	.inline input {
		flex: 1;
		min-width: 0;
		height: var(--touch);
		padding: 0 12px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
	}

	.small {
		min-height: var(--touch);
		padding: 0 14px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}
</style>

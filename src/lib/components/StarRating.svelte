<!--
	The family's 1–5 stars on the recipe page. Tap a star to set it; tap the current one again to
	clear. Optional, like every recipe detail: nothing waits for it.
-->
<script lang="ts">
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { t } from '#lib/i18n/index.ts';
	import { MAX_STARS, newMutationId } from '#lib/mutations.ts';

	let { recipeId, stars }: { recipeId: number; stars: number | null } = $props();

	// local until the next load: shows right away, also offline (the outbox sends it)
	let picked: number | null | undefined = $state();
	const current = $derived(picked !== undefined ? picked : stars);

	async function choose(n: number) {
		const next = n === current ? null : n;
		const before = picked;
		picked = next;
		const [result] = await sync.send({
			id: newMutationId(),
			type: 'set_recipe_stars',
			recipeId,
			stars: next
		});
		if (result && !result.ok) {
			picked = before;
			toasts.show(t.common.failed);
		}
	}
</script>

<div class="stars" role="group" aria-label={t.recipes.stars}>
	{#each Array.from({ length: MAX_STARS }, (_, i) => i + 1) as n (n)}
		<button
			type="button"
			class:on={current !== null && n <= current}
			aria-label={n === current ? t.recipes.clearStars : t.recipes.setStars(n)}
			aria-pressed={n === current}
			onclick={() => void choose(n)}
		>
			<span aria-hidden="true">{current !== null && n <= current ? '★' : '☆'}</span>
		</button>
	{/each}
</div>

<style>
	.stars {
		display: flex;
		margin: 2px 0 0 -10px;
	}

	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		font-size: 24px;
		line-height: 1;
		color: var(--c-border-strong);
		cursor: pointer;
	}

	button.on {
		color: var(--c-star);
	}
</style>

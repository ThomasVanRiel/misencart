<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Toast from '#lib/components/Toast.svelte';
	import { qtyToText } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const r = $derived(data.recipe);
	let busy = $state(false);

	const factorText = (m: number) => `×${String(m).replace('.', ',')}`;

	/** Link the recipe into this family's recipes (or find it there); its id, or null. */
	async function link(): Promise<number | null> {
		if (data.mine) return data.mine;
		const res = await fetch(`/api/public/${r.id}/link`, { method: 'POST' }).catch(() => null);
		if (!res?.ok) return null;
		return ((await res.json()) as { recipeId: number }).recipeId;
	}

	async function add() {
		busy = true;
		const id = await link();
		busy = false;
		if (!id) return toasts.show(nl.common.failed);
		toasts.show(nl.shared.added(r.name));
		await goto(resolve('/recipes/[id]', { id: String(id) }));
	}

	async function addToList() {
		busy = true;
		const id = await link();
		const res = id
			? await fetch('/api/mutations', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({
						mutations: [{ id: newMutationId(), type: 'plan_meal', recipeId: id }]
					})
				}).catch(() => null)
			: null;
		busy = false;
		const result = res?.ok
			? ((await res.json()) as { results: { ok: boolean; result?: { mealId?: number } }[] })
					.results[0]
			: undefined;
		const mealId = result?.ok ? result.result?.mealId : undefined;
		if (!mealId) return toasts.show(nl.common.failed);
		// going back from Nakijken takes the meal off again (the recipe stays linked)
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route + query string
		await goto(`${resolve('/check')}?undo=${mealId}`);
	}
</script>

<svelte:head>
	<title>{r.name}</title>
	<meta
		name="description"
		content={[r.author ? nl.shared.by(r.author) : null, r.ingredients.join(', ')]
			.filter(Boolean)
			.join(' · ')}
	/>
</svelte:head>

<main>
	<a class="back" href={resolve('/public')}>‹ {nl.shared.title}</a>
	<h1>{r.name}</h1>
	<p class="meta">
		{[
			r.author ? nl.shared.by(r.author) : null,
			r.minutes ? nl.shared.minutes(r.minutes) : null,
			r.servings ? nl.shared.servings(r.servings) : null
		]
			.filter(Boolean)
			.join(' · ')}
	</p>

	<section>
		<h2>{nl.shared.ingredients}</h2>
		<ul class="box">
			{#each r.lines as line, i (i)}
				<li>
					<span class="amt">
						{line.kind === 'recipe' ? factorText(line.multiplier) : qtyToText(line.qty)}
					</span>
					<span class="nm">
						{#if line.kind === 'recipe' && line.componentId}
							<a href={resolve('/public/[id]', { id: String(line.componentId) })}>{line.name}</a>
						{:else}
							{line.name}
						{/if}
						{#if line.optional}<small>{nl.shared.optional}</small>{/if}
					</span>
				</li>
			{/each}
		</ul>
	</section>

	{#if r.instructions}
		<section>
			<h2>{nl.shared.instructions}</h2>
			<p class="steps">{r.instructions}</p>
		</section>
	{/if}

	{#if data.signedIn}
		<div class="actions">
			<button type="button" class="primary" disabled={busy} onclick={addToList}>
				{nl.shared.addAndList}
			</button>
			{#if data.mine}
				<a class="secondary" href={resolve('/recipes/[id]', { id: String(data.mine) })}>
					{nl.shared.open}
				</a>
			{:else}
				<button type="button" class="secondary" disabled={busy} onclick={add}>
					{nl.shared.add}
				</button>
			{/if}
		</div>
	{:else}
		<p class="login">
			{nl.shared.login}
			<a href={resolve('/login')}>{nl.shared.loginLink}</a>
		</p>
	{/if}
</main>

<Toast />

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 12px var(--gutter) 40px;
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

	.meta {
		margin: -8px 0 0;
		font-size: 14px;
		color: var(--c-muted);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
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

	.box li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		padding: 6px 14px;
		border-bottom: 1px solid var(--c-border);
	}

	.box li:last-child {
		border-bottom: 0;
	}

	.amt {
		width: 72px;
		flex: none;
		font-size: 14px;
		font-weight: 600;
	}

	.nm {
		flex: 1;
		min-width: 0;
		font-size: 15px;
	}

	.nm a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		font-weight: 600;
	}

	small {
		margin-left: 6px;
		font-size: 12px;
		color: var(--c-muted);
	}

	.steps {
		margin: 0;
		white-space: pre-wrap;
		font-size: 15px;
		line-height: 1.5;
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.primary,
	.secondary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 48px;
		border-radius: var(--radius);
		font-size: 15px;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.primary {
		border: 0;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.secondary {
		border: 1px solid var(--c-primary);
		background: var(--c-surface);
		color: var(--c-primary-dark);
	}

	.login {
		margin: 0;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
		font-size: 14px;
	}

	.login a {
		font-weight: 600;
	}
</style>

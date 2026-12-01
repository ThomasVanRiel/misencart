<!--
	The recipe's icon next to its title; tap it to pick another one, or "Automatisch" to let the
	name decide again. Optional, like every recipe detail: nothing waits for it.
-->
<script lang="ts">
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import { ICON_GROUPS, iconFor, isRecipeIcon, type RecipeIcon } from '#lib/recipe-icons.ts';
	import RecipeIconView from './RecipeIcon.svelte';

	interface Props {
		recipeId: number;
		name: string;
		/** the family's pick, null = automatic */
		icon: string | null;
		/** a linked recipe: the author's pick, which "Automatisch" falls back to */
		linkedIcon?: string | null;
	}

	let { recipeId, name, icon, linkedIcon = null }: Props = $props();

	// local until the next load: the pick shows right away, also offline (the outbox sends it)
	let picked: RecipeIcon | null | undefined = $state();
	const current = $derived(picked !== undefined ? picked : isRecipeIcon(icon) ? icon : null);
	const auto = $derived(isRecipeIcon(linkedIcon) ? linkedIcon : iconFor(name));
	const shown = $derived(current ?? auto);
	let open = $state(false);

	async function choose(next: RecipeIcon | null) {
		open = false;
		if (next === current) return;
		const before = picked;
		picked = next;
		const [result] = await sync.send({
			id: newMutationId(),
			type: 'set_recipe_icon',
			recipeId,
			icon: next
		});
		// resolves once the server answered (offline it waits in the outbox)
		if (result && !result.ok) {
			picked = before;
			toasts.show(nl.common.failed);
		}
	}
</script>

<button
	type="button"
	class="current"
	aria-label={nl.recipe.iconPick}
	aria-expanded={open}
	aria-controls="icon-picker"
	onclick={() => (open = !open)}
>
	<RecipeIconView icon={shown} size={30} />
</button>

{#if open}
	<div id="icon-picker" class="picker" role="group" aria-label={nl.recipe.iconPick}>
		<button
			type="button"
			class="auto"
			aria-pressed={current === null}
			onclick={() => void choose(null)}
		>
			<RecipeIconView icon={auto} size={22} />
			<span>
				<b>{nl.recipe.iconAuto}</b>
				<small>{nl.recipe.iconAutoHint}</small>
			</span>
		</button>
		{#each Object.entries(ICON_GROUPS) as [group, icons] (group)}
			<section aria-label={nl.recipe.iconGroups[group as keyof typeof ICON_GROUPS]}>
				<h3>{nl.recipe.iconGroups[group as keyof typeof ICON_GROUPS]}</h3>
				<div class="grid">
					{#each icons as option (option)}
						<button
							type="button"
							class="option"
							aria-label={nl.recipe.iconNames[option]}
							title={nl.recipe.iconNames[option]}
							aria-pressed={current === option}
							onclick={() => void choose(option)}
						>
							<RecipeIconView icon={option} size={24} />
						</button>
					{/each}
				</div>
			</section>
		{/each}
	</div>
{/if}

<style>
	.current {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
		padding: 0;
		border: 1px solid var(--c-border);
		border-radius: var(--radius);
		background: var(--c-surface);
		cursor: pointer;
	}

	.current[aria-expanded='true'] {
		border-color: var(--c-primary);
	}

	.picker {
		flex-basis: 100%;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		background: var(--c-surface);
	}

	.auto {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--touch);
		padding: 6px 10px;
		border: 1px solid var(--c-border);
		border-radius: var(--radius);
		background: none;
		text-align: left;
		cursor: pointer;
	}

	.auto span {
		display: flex;
		flex-direction: column;
	}

	.auto small {
		font-size: 12px;
		color: var(--c-muted);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	h3 {
		margin: 4px 0 0;
		font-family: var(--font-body);
		font-size: 12px;
		font-weight: 600;
		color: var(--c-muted);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(var(--touch), 1fr));
		gap: 6px;
	}

	.option {
		display: flex;
		align-items: center;
		justify-content: center;
		height: var(--touch);
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--radius);
		background: none;
		cursor: pointer;
	}

	.option:hover,
	.auto:hover {
		background: var(--c-primary-tint);
	}

	[aria-pressed='true'] {
		border-color: var(--c-primary);
		background: var(--c-primary-tint);
	}
</style>

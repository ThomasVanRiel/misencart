<!--
	One of the family's recipes in the viewer: Bewerken, the icon picker, planning (list or
	menu), and for a recipe another family shares, who shares it, a copy, or taking it off.
-->
<script lang="ts">
	import { goto, pushState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { planAndCheck, planOnDay } from '#lib/client/plan.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import IconPicker from '#lib/components/IconPicker.svelte';
	import PlanDaySheet from '#lib/components/PlanDaySheet.svelte';
	import RecipeViewer from '#lib/components/RecipeViewer.svelte';
	import type { CookRecipe } from '#lib/cooking.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import type { IsoDate } from '#lib/week.ts';
	import type { PageData } from './$types';

	let { data, onedit }: { data: PageData; onedit: () => void } = $props();

	// The page only shows this when the recipe exists.
	const recipe = $derived(data.cook as CookRecipe);
	const id = $derived(recipe.id);

	async function makeCopy() {
		const res = await fetch(`/api/recipes/${id}/unlink`, { method: 'POST' }).catch(() => null);
		if (!res?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.copied);
		// reload so the page starts from the (now own) recipe
		window.location.reload();
	}

	async function removeLinked() {
		if (!confirm(nl.recipe.confirmDelete)) return;
		const res = await fetch(`/api/recipes/${id}`, { method: 'DELETE' }).catch(() => null);
		if (!res?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.deleted(recipe.name));
		await goto(resolve('/(tabs)/recipes'));
	}

	function planOn(date: IsoDate) {
		history.back();
		void planOnDay({ id, name: recipe.name, hasIngredients: recipe.lines.length > 0 }, date);
	}
</script>

{#snippet icon()}
	{#if data.recipe}
		<IconPicker
			recipeId={data.recipe.id}
			name={data.recipe.name}
			icon={data.recipe.icon}
			linkedIcon={data.recipe.linkedIcon}
		/>
	{/if}
{/snippet}

<RecipeViewer
	{recipe}
	storageKey="misencart:cook:{id}"
	back={{
		href: resolve('/(tabs)/recipes'),
		parents: ['(tabs)', '/recipes/[id]', '/public/[id]'],
		label: nl.cook.back
	}}
	subHref={(sub) => resolve('/recipes/[id]', { id: String(sub) })}
	onedit={data.linked ? undefined : onedit}
	{icon}
	meta={data.share ? [nl.cook.shared] : []}
	notice={data.linked
		? {
				title: nl.recipe.linkedBy(data.linked.author),
				text: nl.recipe.linkedHint,
				link: {
					href: resolve('/public/[id]', { id: String(data.linked.publicId) }),
					label: nl.recipe.shareView
				}
			}
		: null}
	actions={[
		{ label: nl.recipe.addToList, onclick: () => void planAndCheck(id) },
		{ label: nl.cook.toMenu, wide: true, onclick: () => pushState('', { sheet: 'planDay' }) }
	]}
	below={data.linked ? [{ label: nl.recipe.copy, onclick: makeCopy }] : []}
	belowHint={data.linked ? nl.recipe.copyHint : undefined}
	danger={data.linked ? { label: nl.recipe.removeLinked, onclick: removeLinked } : null}
	usedIn={data.usedIn.map((u) => ({
		...u,
		href: resolve('/recipes/[id]', { id: String(u.id) })
	}))}
	noSteps={data.linked ? '' : nl.cook.noSteps}
/>

<PlanDaySheet
	open={page.state.sheet === 'planDay'}
	title={recipe.name}
	onclose={() => history.back()}
	onpick={planOn}
/>

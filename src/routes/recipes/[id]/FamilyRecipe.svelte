<!--
	One of the family's recipes in the viewer: Bewerken, the icon picker, planning (list or
	menu), and for a recipe another family shares, who shares it, a copy, or taking it off.
-->
<script lang="ts">
	import { goto, pushState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { planAndCheck, planOnDay } from '#lib/client/plan.ts';
	import { sharePublicLink } from '#lib/client/share.ts';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import IconPicker from '#lib/components/IconPicker.svelte';
	import PlanDaySheet from '#lib/components/PlanDaySheet.svelte';
	import RecipeNote from '#lib/components/RecipeNote.svelte';
	import RecipeViewer from '#lib/components/RecipeViewer.svelte';
	import StarRating from '#lib/components/StarRating.svelte';
	import type { CookRecipe } from '#lib/cooking.ts';
	import { relativeTime } from '#lib/format.ts';
	import { t } from '#lib/i18n/index.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import { dayMonth, dayShort, fromIsoDate, type IsoDate } from '#lib/week.ts';
	import type { PageData } from './$types';

	let { data, onedit }: { data: PageData; onedit: () => void } = $props();

	// The page only shows this when the recipe exists.
	const recipe = $derived(data.cook as CookRecipe);
	const id = $derived(recipe.id);
	/** shared by this family or linked from another: the public page's slug */
	const publicSlug = $derived(data.share?.slug ?? data.linked?.slug ?? null);

	/** "7× gemaakt · laatst 3 weken geleden · meestal op vrijdag · op het menu: do 3/12" */
	const pastMeals = $derived.by(() => {
		const h = data.history;
		if (!h) return [];
		return [
			h.made ? t.recipes.madeTimes(h.made) : null,
			h.lastMade ? t.recipes.lastMade(relativeTime(fromIsoDate(h.lastMade).toISOString())) : null,
			h.usualDay !== null ? t.recipes.usualDay(t.dates.dayLong[h.usualDay]) : null,
			h.nextPlanned
				? t.recipes.planned(`${dayShort(h.nextPlanned)} ${dayMonth(h.nextPlanned)}`)
				: null
		].filter((bit): bit is string => !!bit);
	});

	// local until the next load: a saved note shows right away, also offline (the outbox sends it)
	let noteEdit: { text: string; by: string | null; at: string } | null | undefined = $state();
	const savedNote = $derived(noteEdit !== undefined ? noteEdit : (data.history?.note ?? null));

	async function saveNote(text: string | null) {
		const before = noteEdit;
		noteEdit = text ? { text, by: data.me, at: new Date().toISOString() } : null;
		const [result] = await sync.send({
			id: newMutationId(),
			type: 'set_recipe_note',
			recipeId: id,
			note: text
		});
		if (result && !result.ok) {
			noteEdit = before;
			toasts.show(t.common.failed);
		}
	}

	async function makeCopy() {
		const res = await fetch(`/api/recipes/${id}/unlink`, { method: 'POST' }).catch(() => null);
		if (!res?.ok) {
			toasts.show(t.common.failed);
			return;
		}
		toasts.show(t.recipe.copied);
		// reload so the page starts from the (now own) recipe
		window.location.reload();
	}

	async function removeLinked() {
		if (!confirm(t.recipe.confirmDelete)) return;
		const res = await fetch(`/api/recipes/${id}`, { method: 'DELETE' }).catch(() => null);
		if (!res?.ok) {
			toasts.show(t.common.failed);
			return;
		}
		toasts.show(t.recipe.deleted(recipe.name));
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

{#snippet rating()}
	{#if data.recipe}
		<StarRating recipeId={data.recipe.id} stars={data.recipe.stars} />
	{/if}
{/snippet}

<RecipeViewer
	{recipe}
	storageKey="misencart:cook:{id}"
	back={{
		href: resolve('/(tabs)/recipes'),
		parents: ['(tabs)', '/recipes/[id]', '/public/[slug]'],
		label: t.cook.back
	}}
	subHref={(sub) => resolve('/recipes/[id]', { id: String(sub) })}
	onedit={data.linked ? undefined : onedit}
	{icon}
	{rating}
	meta={[...(data.share ? [t.cook.shared] : []), ...pastMeals]}
	notice={data.linked
		? {
				title: t.recipe.linkedBy(data.linked.author),
				text: t.recipe.linkedHint,
				link: {
					href: resolve('/public/[slug]', { slug: data.linked.slug }),
					label: t.recipe.shareView
				}
			}
		: null}
	actions={[
		{ label: t.recipe.addToList, onclick: () => void planAndCheck(id) },
		{ label: t.cook.toMenu, wide: true, onclick: () => pushState('', { sheet: 'planDay' }) }
	]}
	below={[
		...(data.linked ? [{ label: t.recipe.copy, onclick: makeCopy }] : []),
		...(publicSlug
			? [
					{
						label: t.shared.shareLink,
						onclick: () => void sharePublicLink(publicSlug, recipe.name)
					}
				]
			: [])
	]}
	belowHint={data.linked ? t.recipe.copyHint : undefined}
	danger={data.linked ? { label: t.recipe.removeLinked, onclick: removeLinked } : null}
	usedIn={data.usedIn.map((u) => ({
		...u,
		href: resolve('/recipes/[id]', { id: String(u.id) })
	}))}
	noSteps={data.linked ? '' : t.cook.noSteps}
>
	{#snippet note({ place, finished })}
		{#if place === 'top'}
			<RecipeNote note={savedNote} mode="show" onsave={saveNote} />
		{:else if !savedNote}
			<RecipeNote note={savedNote} mode={finished ? 'prompt' : 'add'} onsave={saveNote} />
		{/if}
	{/snippet}
</RecipeViewer>

<PlanDaySheet
	open={page.state.sheet === 'planDay'}
	title={recipe.name}
	onclose={() => history.back()}
	onpick={planOn}
/>

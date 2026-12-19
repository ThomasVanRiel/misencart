<!--
	One of the family's recipes in the viewer: Bewerken, the icon picker, planning (list or
	menu), the optional photo of the result, sharing it with everyone (or no longer) and its
	link, and for a recipe another family shares, who shares it, a copy, or taking it off.
-->
<script lang="ts">
	import { goto, pushState } from '$app/navigation';
	import { href } from '#lib/href.ts';
	import { page } from '$app/state';
	import { removeRecipePhoto, uploadRecipePhoto } from '#lib/client/photo.ts';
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
	import { photoUrl } from '#lib/photo.ts';
	import { dayMonth, dayShort, fromIsoDate, type IsoDate } from '#lib/week.ts';
	import type { PageData } from './$types';

	let { data, onedit }: { data: PageData; onedit: () => void } = $props();

	// The page only shows this when the recipe exists.
	const recipe = $derived(data.cook as CookRecipe);
	const id = $derived(recipe.id);
	// local until the next load: the slug once shared from here, null once no longer shared
	let shareEdit: string | null | undefined = $state();
	const sharedSlug = $derived(shareEdit !== undefined ? shareEdit : (data.share?.slug ?? null));
	/** shared by this family or linked from another: the public page's slug */
	const publicSlug = $derived(sharedSlug ?? data.linked?.slug ?? null);
	let sharing = $state(false);

	async function share() {
		if (!confirm(t.recipe.confirmShare(t.recipe.shareHint))) return;
		sharing = true;
		const res = await fetch(`/api/recipes/${id}/share`, {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			// the name stays as it was shared before, else the member's (the editor can change it)
			body: JSON.stringify({ author: data.share?.author ?? data.me })
		}).catch(() => null);
		sharing = false;
		const slug = res?.ok ? ((await res.json()) as { slug: string | null }).slug : null;
		if (!slug) {
			toasts.show(t.common.failed);
			return;
		}
		shareEdit = slug;
		toasts.show(t.recipe.shareDone);
	}

	async function stopSharing() {
		if (!confirm(t.recipe.confirmStopSharing)) return;
		sharing = true;
		const res = await fetch(`/api/recipes/${id}/share`, { method: 'DELETE' }).catch(() => null);
		sharing = false;
		if (!res?.ok) {
			toasts.show(t.common.failed);
			return;
		}
		shareEdit = null;
		toasts.show(t.recipe.stopSharingDone);
	}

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

	// The photo of the result: optional, so without one nothing shows but "Add a photo" at the
	// end. Local until the next load: a picked photo shows right away while it uploads.
	let photoEdit: string | null | undefined = $state();
	const photoSrc = $derived(
		photoEdit !== undefined
			? photoEdit
			: data.recipe?.photo
				? photoUrl(id, data.recipe.photo)
				: null
	);
	let photoInput: HTMLInputElement | undefined = $state();
	let uploading = $state(false);
	/** a photo that didn't load (offline, gone) is hidden rather than shown broken */
	let broken: string | null = $state(null);

	async function photoPicked() {
		const file = photoInput?.files?.[0];
		if (photoInput) photoInput.value = '';
		if (!file) return;
		const before = photoEdit;
		const preview = URL.createObjectURL(file);
		photoEdit = preview;
		uploading = true;
		const version = await uploadRecipePhoto(id, file);
		uploading = false;
		if (version) {
			photoEdit = photoUrl(id, version);
		} else {
			photoEdit = before;
			toasts.show(t.recipe.photoFailed);
		}
		URL.revokeObjectURL(preview);
	}

	async function removePhoto() {
		if (!confirm(t.recipe.confirmRemovePhoto)) return;
		const before = photoEdit;
		photoEdit = null;
		if (!(await removeRecipePhoto(id))) {
			photoEdit = before;
			toasts.show(t.common.failed);
		}
	}

	const photoActions = $derived(
		photoSrc
			? [
					{
						label: t.recipe.changePhoto,
						disabled: uploading,
						onclick: () => photoInput?.click()
					},
					{ label: t.recipe.removePhoto, disabled: uploading, onclick: removePhoto }
				]
			: [{ label: t.recipe.addPhoto, onclick: () => photoInput?.click() }]
	);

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
		await goto(href('/(tabs)/recipes'));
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

{#snippet photo()}
	{#if photoSrc && broken !== photoSrc}
		<img
			class="photo"
			class:uploading
			src={photoSrc}
			alt={t.recipe.photoAlt(recipe.name)}
			onerror={() => (broken = photoSrc)}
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
		href: href('/(tabs)/recipes'),
		parents: ['(tabs)', '/recipes/[id]', '/public/[slug]'],
		label: t.cook.back
	}}
	subHref={(sub) => href('/recipes/[id]', { id: String(sub) })}
	onedit={data.linked ? undefined : onedit}
	{icon}
	{rating}
	{photo}
	meta={[...(sharedSlug ? [t.cook.shared] : []), ...pastMeals]}
	notice={data.linked
		? {
				title: t.recipe.linkedBy(data.linked.author),
				text: t.recipe.linkedHint,
				link: {
					href: href('/public/[slug]', { slug: data.linked.slug }),
					label: t.recipe.shareView
				}
			}
		: null}
	actions={[
		{ label: t.recipe.addToList, onclick: () => void planAndCheck(id) },
		{ label: t.cook.toMenu, wide: true, onclick: () => pushState('', { sheet: 'planDay' }) }
	]}
	below={[
		...photoActions,
		...(data.linked ? [{ label: t.recipe.copy, onclick: makeCopy }] : []),
		...(publicSlug
			? [
					{
						label: t.shared.shareLink,
						onclick: () => void sharePublicLink(publicSlug, recipe.name)
					}
				]
			: []),
		...(data.linked
			? []
			: sharedSlug
				? [{ label: t.recipe.stopSharing, disabled: sharing, onclick: stopSharing }]
				: [{ label: t.recipe.share, disabled: sharing, onclick: share }])
	]}
	belowHint={data.linked ? t.recipe.copyHint : undefined}
	danger={data.linked ? { label: t.recipe.removeLinked, onclick: removeLinked } : null}
	usedIn={data.usedIn.map((u) => ({
		...u,
		href: href('/recipes/[id]', { id: String(u.id) })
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

<input
	bind:this={photoInput}
	type="file"
	accept="image/*"
	hidden
	aria-hidden="true"
	tabindex="-1"
	onchange={photoPicked}
/>

<style>
	.photo {
		display: block;
		width: 100%;
		max-height: 60vh;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		border-radius: var(--radius-lg);
		background: var(--c-track);
	}

	.photo.uploading {
		opacity: 0.6;
	}
</style>

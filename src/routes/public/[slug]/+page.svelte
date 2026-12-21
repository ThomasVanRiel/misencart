<!--
	A recipe a family shares, in the same viewer as the family's own recipes: servings, steps,
	timers and cooking mode work without signing in. Signed in, it can go on the list or the menu
	(linking it into the family's recipes first) or be added to them; the family that shares it
	can stop sharing it here.
-->
<script lang="ts">
	import { goto, pushState } from '$app/navigation';
	import { href } from '#lib/href.ts';
	import { page } from '$app/state';
	import { planAndCheck, planOnDay } from '#lib/client/plan.ts';
	import { sharePublicLink } from '#lib/client/share.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import PlanDaySheet from '#lib/components/PlanDaySheet.svelte';
	import RecipeIcon from '#lib/components/RecipeIcon.svelte';
	import RecipeViewer, { type ViewerAction } from '#lib/components/RecipeViewer.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { recipeIcon } from '#lib/recipe-icons.ts';
	import type { IsoDate } from '#lib/week.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const r = $derived(data.recipe);
	let busy = $state(false);

	/** Link the recipe into this family's recipes (or find it there); its id, or null. */
	async function link(): Promise<number | null> {
		if (data.mine) return data.mine;
		busy = true;
		const res = await fetch(`/api/public/${r.id}/link`, { method: 'POST' }).catch(() => null);
		busy = false;
		if (!res?.ok) return null;
		return ((await res.json()) as { recipeId: number }).recipeId;
	}

	async function add() {
		const id = await link();
		if (!id) return toasts.show(t.common.failed);
		toasts.show(t.shared.added(r.name));
		await goto(href('/recipes/[id]', { id: String(id) }));
	}

	/** Going back from Nakijken takes the meal off again (the recipe stays linked). */
	async function addToList() {
		const id = await link();
		if (!id) return toasts.show(t.common.failed);
		await planAndCheck(id);
	}

	async function planOn(date: IsoDate) {
		history.back();
		const id = await link();
		if (!id) return toasts.show(t.common.failed);
		await planOnDay({ id, name: r.name, hasIngredients: data.cook.lines.length > 0 }, date);
	}

	const actions = $derived<ViewerAction[]>(
		data.signedIn
			? [
					{ label: t.shared.addAndList, disabled: busy, onclick: () => void addToList() },
					{
						label: t.cook.toMenu,
						wide: true,
						disabled: busy,
						onclick: () => pushState('', { sheet: 'planDay' })
					}
				]
			: []
	);
	/** Back to the list: nothing is left to show here, and going back mustn't come here again. */
	async function stopSharing() {
		if (!data.mine || !confirm(t.recipe.confirmStopSharing)) return;
		busy = true;
		const res = await fetch(`/api/recipes/${data.mine}/share`, { method: 'DELETE' }).catch(
			() => null
		);
		busy = false;
		if (!res?.ok) return toasts.show(t.common.failed);
		await goto(href('/public'), { replaceState: true });
		toasts.show(t.recipe.stopSharingDone);
	}

	/** a sub-recipe's link; an id it doesn't know redirects to its slug */
	function subSlug(id: number): string {
		return data.slugs.get(id) ?? String(id);
	}
	const below = $derived<ViewerAction[]>([
		...(!data.signedIn
			? []
			: data.mine
				? [
						{
							label: t.shared.open,
							onclick: () => void goto(href('/recipes/[id]', { id: String(data.mine) }))
						},
						...(data.own
							? [{ label: t.recipe.stopSharing, disabled: busy, onclick: () => void stopSharing() }]
							: [])
					]
				: [{ label: t.shared.add, disabled: busy, onclick: () => void add() }])
	]);
</script>

<svelte:head>
	<meta
		name="description"
		content={[r.author ? t.shared.by(r.author) : null, r.ingredients.join(', ')]
			.filter(Boolean)
			.join(' · ')}
	/>
</svelte:head>

{#snippet icon()}
	<span class="icon"><RecipeIcon icon={recipeIcon(r)} size={30} /></span>
{/snippet}

{#key data.cook.id}
	<RecipeViewer
		recipe={data.cook}
		storageKey="misencart:cook:public:{data.cook.id}"
		back={{ href: href('/public'), parents: ['/public'], label: `‹ ${t.shared.title}` }}
		subHref={(sub: number) => href('/public/[slug]', { slug: subSlug(sub) })}
		{icon}
		meta={r.author ? [t.shared.by(r.author)] : []}
		{actions}
		{below}
		onshare={() => void sharePublicLink(r.slug, r.name)}
		noSteps=""
	>
		{#if !data.signedIn}
			<p class="login">
				{t.shared.login}
				<a href={href('/login')}>{t.shared.loginLink}</a>
			</p>
		{/if}
	</RecipeViewer>
{/key}

{#if data.signedIn}
	<PlanDaySheet
		open={page.state.sheet === 'planDay'}
		title={r.name}
		onclose={() => history.back()}
		onpick={planOn}
	/>
{/if}

<Toast />

<style>
	.icon {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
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

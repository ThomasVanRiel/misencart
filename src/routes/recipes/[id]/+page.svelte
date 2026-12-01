<!--
	A recipe: read and cook from it (the viewer), or edit it. New recipes open in the editor;
	*Bewerken* opens it over the viewer with shallow routing, so back returns to the recipe.
-->
<script lang="ts">
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import Toast from '#lib/components/Toast.svelte';
	import RecipeEditor from './RecipeEditor.svelte';
	import RecipeViewer from './RecipeViewer.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const editing = $derived(!data.cook || (!data.linked && page.state.editing === true));
</script>

{#if editing}
	<RecipeEditor {data} />
{:else}
	{#key data.cook?.id}
		<RecipeViewer {data} onedit={() => pushState('', { editing: true })} />
	{/key}
{/if}

<Toast />

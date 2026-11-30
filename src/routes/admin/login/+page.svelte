<script lang="ts">
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>{nl.admin.loginTitle}</title></svelte:head>

<AuthPage title={nl.admin.loginTitle} intro={nl.admin.loginIntro}>
	<form method="POST">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label>
			{nl.admin.password}
			<!-- svelte-ignore a11y_autofocus -->
			<input name="password" type="password" autocomplete="current-password" required autofocus />
		</label>
		<button class="primary">{nl.admin.login}</button>
	</form>
</AuthPage>

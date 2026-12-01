<script lang="ts">
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>{t.admin.loginTitle}</title></svelte:head>

<AuthPage title={t.admin.loginTitle} intro={t.admin.loginIntro}>
	<form method="POST">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label>
			{t.admin.password}
			<!-- svelte-ignore a11y_autofocus -->
			<input name="password" type="password" autocomplete="current-password" required autofocus />
		</label>
		<button class="primary">{t.admin.login}</button>
	</form>
</AuthPage>

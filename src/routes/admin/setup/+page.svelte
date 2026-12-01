<script lang="ts">
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>{t.admin.setupTitle}</title></svelte:head>

<AuthPage title={t.admin.setupTitle} intro={t.admin.setupIntro}>
	<form method="POST">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label>
			{t.auth.setupCodeLabel}
			<input name="code" autocomplete="off" autocapitalize="characters" required />
			<span class="hint">{t.auth.setupCodeHint}</span>
		</label>
		<label>
			{t.admin.newPassword}
			<input name="password" type="password" autocomplete="new-password" minlength="12" required />
		</label>
		<label>
			{t.admin.repeatPassword}
			<input name="repeat" type="password" autocomplete="new-password" minlength="12" required />
		</label>
		<button class="primary">{t.admin.save}</button>
	</form>
</AuthPage>

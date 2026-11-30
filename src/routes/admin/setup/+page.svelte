<script lang="ts">
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>{nl.admin.setupTitle}</title></svelte:head>

<AuthPage title={nl.admin.setupTitle} intro={nl.admin.setupIntro}>
	<form method="POST">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label>
			{nl.auth.setupCodeLabel}
			<input name="code" autocomplete="off" autocapitalize="characters" required />
			<span class="hint">{nl.auth.setupCodeHint}</span>
		</label>
		<label>
			{nl.admin.newPassword}
			<input name="password" type="password" autocomplete="new-password" minlength="12" required />
		</label>
		<label>
			{nl.admin.repeatPassword}
			<input name="repeat" type="password" autocomplete="new-password" minlength="12" required />
		</label>
		<button class="primary">{nl.admin.save}</button>
	</form>
</AuthPage>

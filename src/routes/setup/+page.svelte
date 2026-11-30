<script lang="ts">
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>{nl.auth.setupTitle}</title></svelte:head>

<AuthPage title={nl.auth.setupTitle} intro={nl.auth.setupIntro}>
	<form method="POST">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label>
			{nl.auth.setupCodeLabel}
			<input name="code" autocomplete="off" autocapitalize="characters" required />
			<span class="hint">{nl.auth.setupCodeHint}</span>
		</label>
		<label>
			{nl.auth.newPinLabel}
			<input name="pin" type="password" autocomplete="new-password" minlength="6" required />
		</label>
		<label>
			{nl.auth.repeatPinLabel}
			<input name="repeat" type="password" autocomplete="new-password" minlength="6" required />
		</label>
		<label>
			{nl.auth.yourName}
			<input
				name="name"
				autocomplete="given-name"
				value={form?.name ?? ''}
				maxlength="40"
				required
			/>
		</label>
		<button class="primary">{nl.auth.start}</button>
	</form>
</AuthPage>

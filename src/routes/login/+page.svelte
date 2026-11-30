<script lang="ts">
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const family = $derived(form?.family ?? data.family);
</script>

<svelte:head><title>{nl.auth.loginTitle}</title></svelte:head>

<AuthPage title={nl.auth.loginTitle} intro={nl.auth.loginIntro}>
	<form method="POST">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label>
			{nl.auth.familyLabel}
			<!-- svelte-ignore a11y_autofocus -->
			<input
				name="family"
				value={family}
				autocomplete="organization"
				autocapitalize="words"
				required
				autofocus={!family}
			/>
		</label>
		<label>
			{nl.auth.pinLabel}
			<!-- svelte-ignore a11y_autofocus -->
			<input
				name="pin"
				type="password"
				autocomplete="current-password"
				required
				autofocus={!!family}
			/>
		</label>
		<button class="primary">{nl.auth.login}</button>
	</form>
</AuthPage>

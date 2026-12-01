<script lang="ts">
	import { resolve } from '$app/paths';
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const family = $derived(form?.family ?? data.family);
</script>

<svelte:head><title>{t.auth.loginTitle}</title></svelte:head>

<AuthPage title={t.auth.loginTitle} intro={t.auth.loginIntro}>
	<form method="POST">
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<label>
			{t.auth.familyLabel}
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
			{t.auth.pinLabel}
			<!-- svelte-ignore a11y_autofocus -->
			<input
				name="pin"
				type="password"
				autocomplete="current-password"
				required
				autofocus={!!family}
			/>
		</label>
		<button class="primary">{t.auth.login}</button>
	</form>
	<a class="more" href={resolve('/welcome')}>{t.welcome.whatIsThis}</a>
</AuthPage>

<style>
	.more {
		display: inline-flex;
		align-items: center;
		align-self: center;
		min-height: var(--touch);
		font-weight: 500;
	}
</style>

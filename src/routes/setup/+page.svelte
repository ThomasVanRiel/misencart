<script lang="ts">
	import { resolve } from '$app/paths';
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { SOURCE_URL } from '#lib/links.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const invite = $derived(data.kind === 'invite');
</script>

<svelte:head><title>{invite ? t.auth.inviteTitle : t.auth.setupTitle}</title></svelte:head>

<AuthPage
	title={invite ? t.auth.inviteTitle : t.auth.setupTitle}
	intro={data.kind === 'none' ? undefined : invite ? t.auth.inviteIntro : t.auth.setupIntro}
>
	{#if data.kind === 'none'}
		<p class="error" role="alert">{t.auth.inviteInvalid}</p>
		<a class="primary link" href={resolve('/login')}>{t.auth.login}</a>
	{:else}
		{#if invite}
			<aside class="honest">
				<b>{t.auth.honestTitle}</b>
				<span>{t.auth.honestText}</span>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{t.auth.openSource} ↗</a>
			</aside>
		{/if}
		<form method="POST">
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			{#if data.kind === 'first'}
				<label>
					{t.auth.setupCodeLabel}
					<input name="code" autocomplete="off" autocapitalize="characters" required />
					<span class="hint">{t.auth.setupCodeHint}</span>
				</label>
			{/if}
			<label>
				{t.auth.familyLabel}
				<input
					name="family"
					value={form?.family ?? ''}
					autocomplete="organization"
					autocapitalize="words"
					maxlength="60"
					required
				/>
				<span class="hint">{t.auth.familyHint}</span>
			</label>
			<label>
				{t.auth.newPinLabel}
				<input name="pin" type="password" autocomplete="new-password" minlength="8" required />
			</label>
			<label>
				{t.auth.repeatPinLabel}
				<input name="repeat" type="password" autocomplete="new-password" minlength="8" required />
			</label>
			<label>
				{t.auth.yourName}
				<input
					name="name"
					autocomplete="given-name"
					value={form?.name ?? ''}
					maxlength="40"
					required
				/>
			</label>
			<button class="primary">{t.auth.start}</button>
		</form>
	{/if}
</AuthPage>

<style>
	.honest {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-surface);
		border: 1px dashed var(--c-control);
		font-size: 13px;
		color: var(--c-muted);
	}

	.honest a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		align-self: flex-start;
		font-weight: 500;
	}

	.honest b {
		font-size: 14px;
		color: var(--c-ink);
	}

	.link {
		display: flex;
		align-items: center;
		justify-content: center;
		text-decoration: none;
	}

	.link:hover {
		color: var(--c-on-fill);
	}
</style>

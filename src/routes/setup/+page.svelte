<script lang="ts">
	import { resolve } from '$app/paths';
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import { SOURCE_URL } from '#lib/links.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const invite = $derived(data.kind === 'invite');
</script>

<svelte:head><title>{invite ? nl.auth.inviteTitle : nl.auth.setupTitle}</title></svelte:head>

<AuthPage
	title={invite ? nl.auth.inviteTitle : nl.auth.setupTitle}
	intro={data.kind === 'none' ? undefined : invite ? nl.auth.inviteIntro : nl.auth.setupIntro}
>
	{#if data.kind === 'none'}
		<p class="error" role="alert">{nl.auth.inviteInvalid}</p>
		<a class="primary link" href={resolve('/login')}>{nl.auth.login}</a>
	{:else}
		{#if invite}
			<aside class="honest">
				<b>{nl.auth.honestTitle}</b>
				<span>{nl.auth.honestText}</span>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{nl.auth.openSource} ↗</a>
			</aside>
		{/if}
		<form method="POST">
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			{#if data.kind === 'first'}
				<label>
					{nl.auth.setupCodeLabel}
					<input name="code" autocomplete="off" autocapitalize="characters" required />
					<span class="hint">{nl.auth.setupCodeHint}</span>
				</label>
			{/if}
			<label>
				{nl.auth.familyLabel}
				<input
					name="family"
					value={form?.family ?? ''}
					autocomplete="organization"
					autocapitalize="words"
					maxlength="60"
					required
				/>
				<span class="hint">{nl.auth.familyHint}</span>
			</label>
			<label>
				{nl.auth.newPinLabel}
				<input name="pin" type="password" autocomplete="new-password" minlength="8" required />
			</label>
			<label>
				{nl.auth.repeatPinLabel}
				<input name="repeat" type="password" autocomplete="new-password" minlength="8" required />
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

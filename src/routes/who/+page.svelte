<script lang="ts">
	import AuthPage from '#lib/components/AuthPage.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>{nl.auth.whoTitle}</title></svelte:head>

<AuthPage title={nl.auth.whoTitle} intro={`${nl.auth.family(data.family)}. ${nl.auth.whoIntro}`}>
	{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}

	{#if data.members.length}
		<form method="POST" action="?/pick" class="members">
			{#each data.members as member (member.id)}
				<button
					class="secondary"
					name="member"
					value={member.id}
					aria-pressed={member.id === data.current}
				>
					{member.name}
				</button>
			{/each}
		</form>
	{/if}

	<form method="POST" action="?/create">
		<label>
			{data.members.length ? nl.auth.someoneElse : nl.auth.yourName}
			<input name="name" autocomplete="given-name" maxlength="40" required />
		</label>
		<button class="primary">{nl.auth.addMe}</button>
	</form>

	<form
		method="POST"
		action="?/logout"
		class="logout"
		onsubmit={() => navigator.serviceWorker?.controller?.postMessage({ type: 'clear-pages' })}
	>
		<button class="link">{nl.auth.logout}</button>
	</form>
</AuthPage>

<style>
	.members {
		display: grid !important;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px !important;
	}

	.members button[aria-pressed='true'] {
		border: 2px solid var(--c-primary);
		background: var(--c-primary-tint);
	}

	.logout {
		align-items: center;
	}

	.link {
		min-height: var(--touch);
		border: 0;
		background: none;
		color: var(--c-muted);
		font-size: 14px;
		text-decoration: underline;
		cursor: pointer;
	}
</style>

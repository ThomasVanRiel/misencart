<script lang="ts">
	import { page } from '$app/state';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const SCOPES = ['read', 'add', 'full'] as const;
	/** the OAuth parameters stay in the URL; the action name is added to them */
	const action = (name: string) => `${page.url.search}&/${name}`;
</script>

<svelte:head><title>{nl.oauth.title}</title></svelte:head>

<main>
	{#if data.invalid}
		<h1>{nl.oauth.invalidTitle}</h1>
		<p class="muted">{nl.oauth.invalid}</p>
	{:else}
		<h1>{nl.oauth.title}</h1>
		<p>
			{nl.oauth.intro(data.client ?? nl.oauth.defaultClient, data.family)}
		</p>

		<aside class="honest">
			<h2>{nl.connections.honestTitle}</h2>
			<p>{nl.connections.honestText}</p>
		</aside>

		<form class="box" method="POST" action={action('approve')}>
			<label>
				<span>{nl.oauth.label}</span>
				<input
					name="label"
					maxlength={data.maxLabel}
					autocomplete="off"
					value={data.client ?? nl.oauth.defaultLabel}
					aria-describedby="label-hint"
				/>
				<span class="s" id="label-hint">{nl.oauth.labelHint}</span>
			</label>
			<label>
				<span>{nl.connections.member}</span>
				<select name="member" aria-describedby="member-hint">
					{#each data.members as m (m.id)}
						<option value={m.id} selected={m.id === data.me}>{m.name}</option>
					{/each}
				</select>
				<span class="s" id="member-hint">{nl.connections.memberHint}</span>
			</label>
			<fieldset>
				<legend>{nl.connections.scope}</legend>
				{#each SCOPES as s (s)}
					<label class="radio">
						<input type="radio" name="scope" value={s} checked={s === data.scope} />
						<span class="t">
							{nl.connections.scopes[s]}
							<span class="s">{nl.connections.scopeHints[s]}</span>
						</span>
					</label>
				{/each}
			</fieldset>
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			<p class="s">{nl.oauth.returnTo(data.returnHost)}</p>
			<button class="primary">{nl.oauth.allow}</button>
		</form>
		<form method="POST" action={action('deny')}>
			<button class="secondary">{nl.oauth.deny}</button>
		</form>
	{/if}
</main>

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 24px var(--gutter) 32px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	h1,
	p {
		margin: 0;
	}

	.muted {
		color: var(--c-muted);
	}

	h2 {
		margin: 0 0 4px;
		font-family: var(--font-body);
		font-size: 12px;
		font-weight: 600;
		color: var(--c-muted);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.honest {
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-ground);
		border: 1px solid var(--c-border);
	}

	.honest p {
		font-size: 13px;
		line-height: 1.45;
	}

	.box {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 14px;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
	}

	.box label:not(.radio) {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 14px;
		font-weight: 500;
	}

	input[name='label'],
	select {
		height: var(--touch);
		padding: 0 10px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 15px;
	}

	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	legend {
		margin-bottom: 4px;
		font-size: 14px;
		font-weight: 500;
	}

	.radio {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		min-height: var(--touch);
		padding: 6px 0;
		font-size: 15px;
		cursor: pointer;
	}

	.radio input {
		width: 20px;
		height: 20px;
		margin: 1px 0 0;
		accent-color: var(--c-primary);
	}

	.t {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.s {
		font-size: 12px;
		font-weight: 400;
		color: var(--c-muted);
	}

	.error {
		font-size: 13px;
		color: var(--c-warn);
	}

	.primary,
	.secondary {
		width: 100%;
		height: 52px;
		border-radius: var(--radius-lg);
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
	}

	.primary {
		border: 0;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.secondary {
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-text, inherit);
	}
</style>

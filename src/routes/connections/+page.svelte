<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Toast from '#lib/components/Toast.svelte';
	import { relativeTime } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const SCOPES = ['read', 'add', 'full'] as const;
	let scope = $state<(typeof SCOPES)[number]>('full');
	/** hide the one-time token once the person is done with it */
	let dismissed = $state(false);
	const created = $derived(form && 'created' in form && !dismissed ? form.created : null);
	const command = $derived(
		created
			? `claude mcp add --transport http misencart ${data.mcpUrl} --header "Authorization: Bearer ${created.token}"`
			: ''
	);

	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			toasts.show(nl.connections.copied);
		} catch {
			// clipboard not allowed (http): the text is selectable on screen
		}
	}
</script>

<svelte:head><title>{nl.connections.title}</title></svelte:head>

<main>
	<a
		href={resolve('/settings')}
		class="back"
		onclick={(e) => history.length > 1 && (e.preventDefault(), history.back())}
	>
		{nl.connections.back}
	</a>
	<h1>{nl.connections.title}</h1>
	<p class="muted">{nl.connections.intro}</p>

	<aside class="honest">
		<h2>{nl.connections.honestTitle}</h2>
		<p>{nl.connections.honestText}</p>
	</aside>

	{#if created}
		<div class="token" role="status">
			<p><b>{nl.connections.created(created.label)}</b></p>
			<p>{nl.connections.tokenOnce}</p>
			<div class="copyrow">
				<input
					readonly
					value={created.token}
					aria-label={nl.connections.tokenLabel}
					onfocus={(e) => e.currentTarget.select()}
				/>
				<button type="button" class="small" onclick={() => copy(created.token)}>
					{nl.connections.copy}
				</button>
			</div>
			<p>{nl.connections.claudeCode}</p>
			<div class="copyrow">
				<textarea readonly rows="3" aria-label={nl.connections.claudeCode}>{command}</textarea>
				<button type="button" class="small" onclick={() => copy(command)}>
					{nl.connections.copy}
				</button>
			</div>
			<p class="s">{nl.connections.otherClients(data.mcpUrl)}</p>
			<button type="button" class="small" onclick={() => (dismissed = true)}>
				{nl.connections.done}
			</button>
		</div>
	{/if}

	<section>
		<h2>{nl.connections.active}</h2>
		{#if data.tokens.length}
			<ul class="box">
				{#each data.tokens as t (t.id)}
					<li>
						<span class="t">
							<b>{t.label}</b>
							<span class="s">
								{t.memberName} · {nl.connections.scopes[t.scope]} ·
								{t.lastUsedAt
									? nl.connections.lastUsed(relativeTime(t.lastUsedAt))
									: nl.connections.neverUsed}
							</span>
						</span>
						<form
							method="POST"
							action="?/revoke"
							use:enhance={({ cancel }) => {
								if (!confirm(nl.connections.confirmRevoke(t.label))) return cancel();
								return async ({ update, result }) => {
									await update();
									if (result.type === 'success') toasts.show(nl.connections.revoked(t.label));
								};
							}}
						>
							<input type="hidden" name="id" value={t.id} />
							<button class="small danger" aria-label={nl.connections.revokeLabel(t.label)}>
								{nl.connections.revoke}
							</button>
						</form>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">{nl.connections.empty}</p>
		{/if}
	</section>

	<section>
		<h2>{nl.connections.new}</h2>
		<form
			class="new box"
			method="POST"
			action="?/create"
			use:enhance={() =>
				async ({ update, result }) => {
					await update();
					if (result.type === 'success') dismissed = false;
				}}
		>
			<label>
				<span>{nl.connections.label}</span>
				<input
					name="label"
					required
					maxlength="60"
					autocomplete="off"
					placeholder={nl.connections.labelPlaceholder}
				/>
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
						<input type="radio" name="scope" value={s} bind:group={scope} />
						<span class="t">
							{nl.connections.scopes[s]}
							<span class="s">{nl.connections.scopeHints[s]}</span>
						</span>
					</label>
				{/each}
			</fieldset>
			{#if form && 'error' in form}<p class="error" role="alert">{form.error}</p>{/if}
			<button class="primary">{nl.connections.create}</button>
		</form>
	</section>
</main>

<Toast />

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 12px var(--gutter) 32px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		align-self: flex-start;
		font-size: 14px;
		font-weight: 500;
		text-decoration: none;
	}

	h1 {
		margin: 0;
	}

	.muted {
		margin: 0;
		color: var(--c-muted);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	h2 {
		margin: 0 0 0 2px;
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

	.honest h2 {
		margin: 0 0 4px;
	}

	.honest p {
		margin: 0;
		font-size: 13px;
		line-height: 1.45;
	}

	.box {
		margin: 0;
		padding: 0;
		list-style: none;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	li {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 56px;
		padding: 6px 14px;
		border-bottom: 1px solid var(--c-border);
	}

	li:last-child {
		border-bottom: 0;
	}

	.t {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		overflow-wrap: anywhere;
	}

	.s {
		font-size: 12px;
		color: var(--c-muted);
	}

	.new {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 14px;
	}

	.new label:not(.radio) {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 14px;
		font-weight: 500;
	}

	.new input[name='label'],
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

	.error {
		margin: 0;
		font-size: 13px;
		color: var(--c-warn);
	}

	.small {
		min-height: var(--touch);
		padding: 0 12px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}

	.danger {
		color: var(--c-warn);
	}

	.primary {
		width: 100%;
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary);
		color: #fff;
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
	}

	.token {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
	}

	.token p {
		margin: 0;
		font-size: 13px;
	}

	.copyrow {
		align-self: stretch;
		display: flex;
		gap: 8px;
		align-items: flex-start;
	}

	.copyrow input,
	.copyrow textarea {
		flex: 1;
		min-width: 0;
		padding: 10px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		font-family: ui-monospace, monospace;
		font-size: 12px;
		resize: none;
	}

	.copyrow input {
		height: var(--touch);
		padding: 0 10px;
	}
</style>

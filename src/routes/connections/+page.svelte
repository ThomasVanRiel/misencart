<script lang="ts">
	import { enhance } from '$app/forms';
	import { href } from '#lib/href.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { relativeTime } from '#lib/format.ts';
	import { LOCALE_NAMES, t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const SCOPES = ['read', 'add', 'full'] as const;
	let scope = $state<(typeof SCOPES)[number]>('full');
	/** hide the one-time token once the person is done with it */
	let dismissed = $state(false);
	const created = $derived(form && 'created' in form && !dismissed ? form.created : null);
	const paired = $derived(form && 'paired' in form ? form.paired : null);
	const pairError = $derived(form && 'pairError' in form ? form.pairError : null);
	const pairCode = $derived(
		(form && 'code' in form && typeof form.code === 'string' ? form.code : null) ?? data.pairCode
	);
	const header = $derived(created ? `api-key: ${created.token}` : '');
	const endpoints = $derived([
		{ label: t.connections.endpointMcp, url: `POST ${data.origin}/mcp` },
		{ label: t.connections.endpointAdd, url: `POST ${data.origin}/api/add` },
		{ label: t.connections.endpointSummary, url: `GET ${data.origin}/api/summary` }
	]);

	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			toasts.show(t.connections.copied);
		} catch {
			// clipboard not allowed (http): the text is selectable on screen
		}
	}
</script>

<svelte:head><title>{t.connections.title}</title></svelte:head>

<main>
	<BackLink href={href('/settings')} parents={['/settings']} label={t.connections.back} />
	<h1>{t.connections.title}</h1>
	<p class="muted">{t.connections.intro}</p>

	<aside class="honest">
		<h2>{t.connections.honestTitle}</h2>
		<p>{t.connections.honestText}</p>
	</aside>

	{#if created}
		<div class="token" role="status">
			<p><b>{t.connections.created(created.label)}</b></p>
			<p>{t.connections.tokenOnce}</p>
			<div class="copyrow">
				<input
					readonly
					value={created.token}
					aria-label={t.connections.tokenLabel}
					onfocus={(e) => e.currentTarget.select()}
				/>
				<button type="button" class="small" onclick={() => copy(created.token)}>
					{t.connections.copy}
				</button>
			</div>
			<p>{t.connections.useKey}</p>
			<div class="copyrow">
				<input
					readonly
					value={header}
					aria-label={t.connections.header}
					onfocus={(e) => e.currentTarget.select()}
				/>
				<button type="button" class="small" onclick={() => copy(header)}>
					{t.connections.copy}
				</button>
			</div>
			<p class="s">{t.connections.bearer}</p>
			<p>{t.connections.endpoints}</p>
			<dl class="endpoints">
				{#each endpoints as e (e.url)}
					<dt>{e.label}</dt>
					<dd><code>{e.url}</code></dd>
				{/each}
			</dl>
			<button type="button" class="small" onclick={() => (dismissed = true)}>
				{t.connections.done}
			</button>
		</div>
	{/if}

	<section>
		<h2>{t.connections.signIn}</h2>
		<p class="muted s">{t.connections.signInText}</p>
		<div class="copyrow">
			<input
				readonly
				value={data.mcpUrl}
				aria-label={t.connections.mcpUrl}
				onfocus={(e) => e.currentTarget.select()}
			/>
			<button type="button" class="small" onclick={() => copy(data.mcpUrl)}>
				{t.connections.copy}
			</button>
		</div>
	</section>

	<section id="watch">
		<h2>{t.connections.watchTitle}</h2>
		<p class="muted s">{t.connections.watchText}</p>
		{#if paired}
			<p class="paired" role="status">{t.connections.watchPaired(paired.label)}</p>
		{:else}
			<form class="new box" method="POST" action="?/pair" use:enhance>
				<label>
					<span>{t.connections.watchCode}</span>
					<input
						name="code"
						required
						maxlength="12"
						autocomplete="off"
						autocapitalize="characters"
						spellcheck="false"
						class="code"
						value={pairCode}
						placeholder={t.connections.watchCodePlaceholder}
					/>
				</label>
				<label>
					<span>{t.connections.watchMember}</span>
					<select name="member">
						{#each data.members as m (m.id)}
							<option value={m.id} selected={m.id === data.me}>{m.name}</option>
						{/each}
					</select>
				</label>
				{#if pairError}<p class="error" role="alert">{pairError}</p>{/if}
				<button class="primary">{t.connections.watchPair}</button>
			</form>
		{/if}
	</section>

	<section>
		<h2>{t.connections.active}</h2>
		{#if data.tokens.length}
			<ul class="box">
				{#each data.tokens as token (token.id)}
					<li>
						<span class="t">
							<b>{token.label}</b>
							<span class="s">
								{token.memberName} · {t.connections.scopes[token.scope]} ·
								<!-- a watch speaks its own language (docs/WATCH.md) -->
								{#if token.scope !== 'shop'}{LOCALE_NAMES[token.locale]} ·{/if}
								{token.lastUsedAt
									? t.connections.lastUsed(relativeTime(token.lastUsedAt))
									: t.connections.neverUsed}
							</span>
						</span>
						<form
							method="POST"
							action="?/revoke"
							use:enhance={({ cancel }) => {
								if (!confirm(t.connections.confirmRevoke(token.label))) return cancel();
								return async ({ update, result }) => {
									await update();
									if (result.type === 'success') toasts.show(t.connections.revoked(token.label));
								};
							}}
						>
							<input type="hidden" name="id" value={token.id} />
							<button class="small danger" aria-label={t.connections.revokeLabel(token.label)}>
								{t.connections.revoke}
							</button>
						</form>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">{t.connections.empty}</p>
		{/if}
	</section>

	<section>
		<h2>{t.connections.new}</h2>
		<p class="muted s">{t.connections.newHint}</p>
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
				<span>{t.connections.label}</span>
				<input
					name="label"
					required
					maxlength="60"
					autocomplete="off"
					placeholder={t.connections.labelPlaceholder}
				/>
			</label>
			<label>
				<span>{t.connections.member}</span>
				<select name="member" aria-describedby="member-hint">
					{#each data.members as m (m.id)}
						<option value={m.id} selected={m.id === data.me}>{m.name}</option>
					{/each}
				</select>
				<span class="s" id="member-hint">{t.connections.memberHint}</span>
			</label>
			<fieldset>
				<legend>{t.connections.scope}</legend>
				{#each SCOPES as s (s)}
					<label class="radio">
						<input type="radio" name="scope" value={s} bind:group={scope} />
						<span class="t">
							{t.connections.scopes[s]}
							<span class="s">{t.connections.scopeHints[s]}</span>
						</span>
					</label>
				{/each}
			</fieldset>
			{#if form && 'error' in form}<p class="error" role="alert">{form.error}</p>{/if}
			<button class="primary">{t.connections.create}</button>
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
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
	}

	.paired {
		margin: 0;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
	}
	.code {
		font-family: ui-monospace, monospace;
		letter-spacing: 0.08em;
		text-transform: uppercase;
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

	.copyrow input {
		flex: 1;
		min-width: 0;
		height: var(--touch);
		padding: 0 10px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		font-family: ui-monospace, monospace;
		font-size: 12px;
	}

	.endpoints {
		align-self: stretch;
		margin: 0;
		font-size: 12px;
	}

	.endpoints dt {
		color: var(--c-muted);
	}

	.endpoints dd {
		margin: 0 0 6px;
		overflow-wrap: anywhere;
	}

	.endpoints code {
		font-family: ui-monospace, monospace;
	}
</style>

<script lang="ts">
	import { enhance } from '$app/forms';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Toast from '#lib/components/Toast.svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import { dayMonth, toIsoDate } from '#lib/week.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let renaming = $state<number | null>(null);
	const date = (iso: string) => {
		const d = toIsoDate(new Date(iso));
		return `${dayMonth(d)}/${d.slice(0, 4)}`;
	};

	async function copy(link: string) {
		try {
			await navigator.clipboard.writeText(link);
			toasts.show(nl.admin.copied);
		} catch {
			// clipboard not allowed (http): the link is selectable on screen
		}
	}
</script>

<svelte:head><title>{nl.admin.title}</title></svelte:head>

<main>
	<div class="top">
		<h1>{nl.admin.title}</h1>
		<form method="POST" action="?/logout">
			<button class="small">{nl.admin.logout}</button>
		</form>
	</div>
	<p class="muted">{nl.admin.intro}</p>

	<ul class="box">
		{#each data.families as f (f.id)}
			<li>
				<span class="t">
					<b>{f.name}</b>
					<span class="s">
						{nl.admin.since(date(f.createdAt))}{#if f.members !== null}
							· {nl.admin.members(f.members)}{/if}{#if f.disabled}
							· {nl.admin.disabled}{/if}
					</span>
				</span>
				<button
					type="button"
					class="small"
					aria-expanded={renaming === f.id}
					onclick={() => (renaming = renaming === f.id ? null : f.id)}
				>
					{nl.admin.rename}
				</button>
				<form
					method="POST"
					action={f.disabled ? '?/enable' : '?/disable'}
					use:enhance={({ cancel }) => {
						if (!f.disabled && !confirm(nl.admin.confirmDisable(f.name))) cancel();
					}}
				>
					<input type="hidden" name="id" value={f.id} />
					<button class="small" class:danger={!f.disabled}>
						{f.disabled ? nl.admin.enable : nl.admin.disable}
					</button>
				</form>
			</li>
			{#if renaming === f.id}
				<li class="rename">
					<form
						method="POST"
						action="?/resetCode"
						use:enhance={({ cancel }) => {
							if (!confirm(nl.admin.confirmResetCode(f.name))) cancel();
						}}
					>
						<input type="hidden" name="id" value={f.id} />
						<button class="small">{nl.admin.resetCode}</button>
					</form>
				</li>
			{/if}
			{#if renaming === f.id}
				<li class="rename">
					<form
						method="POST"
						action="?/rename"
						use:enhance={() =>
							async ({ update, result }) => {
								await update();
								if (result.type === 'success') renaming = null;
							}}
					>
						<input type="hidden" name="id" value={f.id} />
						<label>
							<span class="s">{nl.admin.renameHint}</span>
							<input
								name="name"
								value={f.name}
								aria-label={nl.admin.renameLabel(f.name)}
								required
							/>
						</label>
						<button class="small">{nl.admin.save}</button>
					</form>
					{#if form && 'renameError' in form}<p class="error" role="alert">
							{form.renameError}
						</p>{/if}
				</li>
			{/if}
		{/each}
	</ul>

	{#if form && 'newCode' in form && form.newCode}
		<div class="invite" role="status">
			<p><b>{nl.admin.newCode(form.newCode.family)}</b></p>
			<p>{nl.admin.newCodeHint}</p>
			<input
				readonly
				value={form.newCode.code}
				aria-label={nl.admin.newCode(form.newCode.family)}
			/>
		</div>
	{/if}

	<form method="POST" action="?/invite" use:enhance>
		<button class="primary">{nl.admin.invite}</button>
	</form>
	{#if form && 'link' in form && form.link}
		<div class="invite" role="status">
			<p>{nl.admin.inviteHint}</p>
			<input
				readonly
				value={form.link}
				aria-label={nl.admin.invite}
				onfocus={(e) => e.currentTarget.select()}
			/>
			<button type="button" class="small" onclick={() => copy(form.link)}>{nl.admin.copy}</button>
		</div>
	{/if}

	{#if data.invites.length}
		<section>
			<h2>{nl.admin.openInvites}</h2>
			<ul class="box">
				{#each data.invites as inv (inv.id)}
					<li>
						<span class="t"><span class="s">{nl.admin.expires(date(inv.expiresAt))}</span></span>
						<form method="POST" action="?/revoke" use:enhance>
							<input type="hidden" name="id" value={inv.id} />
							<button class="small danger">{nl.admin.revoke}</button>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.shared.length}
		<section>
			<h2>{nl.admin.sharedTitle}</h2>
			<ul class="box">
				{#each data.shared as r (r.id)}
					<li>
						<span class="t">
							<b>{r.name}</b>
							<span class="s">{nl.admin.sharedBy(r.family, r.author)}</span>
						</span>
						<form
							method="POST"
							action="?/removeShared"
							use:enhance={({ cancel }) => {
								if (!confirm(nl.admin.confirmRemoveShared(r.name))) cancel();
							}}
						>
							<input type="hidden" name="id" value={r.id} />
							<button class="small danger" aria-label={nl.admin.removeSharedLabel(r.name)}>
								{nl.admin.removeShared}
							</button>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

<Toast />

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 12px var(--gutter) 32px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-top: 8px;
	}

	.muted {
		margin: 0;
		color: var(--c-muted);
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
		margin-bottom: 8px;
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
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.s {
		font-size: 12px;
		color: var(--c-muted);
	}

	li.rename {
		flex-direction: column;
		align-items: stretch;
		background: var(--c-ground);
	}

	.rename form {
		display: flex;
		align-items: flex-end;
		gap: 8px;
	}

	.rename label {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.rename input[name='name'] {
		height: var(--touch);
		padding: 0 10px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		font-size: 15px;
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

	.invite {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
	}

	.invite p {
		flex-basis: 100%;
		margin: 0;
		font-size: 13px;
	}

	.invite input {
		flex: 1;
		min-width: 0;
		height: var(--touch);
		padding: 0 10px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		font-size: 13px;
	}
</style>

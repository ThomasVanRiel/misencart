<!-- "Categorieën": the family's own categories. Rename, recolour, add, remove. -->
<script lang="ts">
	import { href } from '#lib/href.ts';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import CategoryBadge from '#lib/components/CategoryBadge.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { MAX_CATEGORY_NAME_LENGTH, newMutationId, type Mutation } from '#lib/mutations.ts';
	import type { PageProps } from './$types';

	type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

	let { data }: PageProps = $props();
	let editing = $state<number | null>(null);
	let name = $state('');
	let newName = $state('');

	async function send(m: DistributiveOmit<Mutation, 'id'>, done?: string) {
		const [result] = await sync.send({ ...m, id: newMutationId() });
		if (!result?.ok) {
			toasts.show(result && /taken/.test(result.error) ? t.categories.taken : t.common.failed);
			return false;
		}
		if (done) toasts.show(done);
		return true;
	}

	function edit(id: number, current: string) {
		editing = editing === id ? null : id;
		name = current;
	}
</script>

<svelte:head><title>{t.categories.title}</title></svelte:head>

<main>
	<BackLink href={href('/settings')} parents={['/settings', '(tabs)']} label={t.categories.back} />
	<h1>{t.categories.title}</h1>
	<p class="muted">{t.categories.intro}</p>

	<ul class="box">
		{#each data.categories as c (c.id)}
			<li>
				<button
					type="button"
					class="row"
					aria-expanded={editing === c.id}
					aria-label={t.categories.edit(c.name)}
					onclick={() => edit(c.id, c.name)}
				>
					<span class="t"><CategoryBadge category={c} /></span>
					<span class="s">{t.categories.products(c.products)}</span>
					<span class="go" aria-hidden="true">{editing === c.id ? '⌃' : '›'}</span>
				</button>
				{#if editing === c.id}
					<div class="editor">
						<form
							class="inline"
							onsubmit={(e) => {
								e.preventDefault();
								if (name.trim() && name.trim() !== c.name)
									void send({ type: 'rename_category', categoryId: c.id, name: name.trim() });
							}}
						>
							<label class="field">
								<span>{t.categories.name}</span>
								<input bind:value={name} maxlength={MAX_CATEGORY_NAME_LENGTH} required />
							</label>
							<button class="small">{t.categories.save}</button>
						</form>
						<div class="field">
							<span id="hue-{c.id}">{t.categories.color}</span>
							<div class="swatches" role="radiogroup" aria-labelledby="hue-{c.id}">
								{#each data.hues as hue, i (hue)}
									<button
										type="button"
										role="radio"
										aria-checked={c.hue === hue}
										aria-label={t.categories.colorLabel(i + 1)}
										style:--hue={hue}
										onclick={() =>
											c.hue !== hue &&
											void send({ type: 'set_category_hue', categoryId: c.id, hue })}
									></button>
								{/each}
							</div>
						</div>
						<button
							type="button"
							class="remove"
							onclick={() => {
								if (!confirm(t.categories.confirmRemove(c.name))) return;
								editing = null;
								void send(
									{ type: 'remove_category', categoryId: c.id },
									t.categories.removed(c.name)
								);
							}}
						>
							{t.categories.remove}
						</button>
					</div>
				{/if}
			</li>
		{/each}
	</ul>

	<form
		class="inline"
		onsubmit={async (e) => {
			e.preventDefault();
			const clean = newName.trim();
			if (
				clean &&
				(await send({ type: 'create_category', name: clean }, t.categories.created(clean)))
			)
				newName = '';
		}}
	>
		<label class="field">
			<span>{t.categories.create}</span>
			<input
				bind:value={newName}
				placeholder={t.categories.newName}
				maxlength={MAX_CATEGORY_NAME_LENGTH}
				autocomplete="off"
			/>
		</label>
		<button class="small">{t.categories.add}</button>
	</form>

	<p class="hint">{t.categories.assistant}</p>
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

	.muted,
	.hint {
		margin: 0;
		color: var(--c-muted);
	}

	.hint {
		font-size: 12px;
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

	li + li {
		border-top: 1px solid var(--c-border);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 52px;
		padding: 6px 16px;
		border: 0;
		background: none;
		text-align: left;
		cursor: pointer;
	}

	.t {
		flex: 1;
		display: flex;
		font-size: 15px;
	}

	.t :global(.badge) {
		max-width: none;
		padding: 3px 8px;
		font-size: 14px;
		line-height: 20px;
	}

	.s {
		font-size: 12px;
		color: var(--c-muted);
	}

	.go {
		color: var(--c-control);
	}

	.editor {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 4px 16px 12px;
	}

	.inline {
		display: flex;
		align-items: flex-end;
		gap: 8px;
	}

	.field {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
	}

	.field input {
		height: var(--touch);
		padding: 0 12px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		font-weight: 400;
	}

	.small {
		min-width: var(--touch);
		min-height: var(--touch);
		padding: 0 14px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.swatches {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.swatches button {
		width: var(--touch);
		height: var(--touch);
		border: 0;
		border-radius: 50%;
		background: none;
		cursor: pointer;
		position: relative;
	}

	.swatches button::after {
		content: '';
		position: absolute;
		inset: 8px;
		border-radius: 50%;
		background: hsl(var(--hue) var(--cat-s) var(--cat-bg-l));
		border: 2px solid hsl(var(--hue) var(--cat-s) var(--cat-ink-l));
	}

	.swatches button[aria-checked='true']::after {
		inset: 4px;
		box-shadow: 0 0 0 2px var(--c-surface) inset;
		background: hsl(var(--hue) var(--cat-s) var(--cat-ink-l));
	}

	.remove {
		align-self: flex-start;
		min-height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		color: var(--c-warn);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}
</style>

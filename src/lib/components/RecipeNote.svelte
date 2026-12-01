<!--
	"Volgende keer": the family's own note on a recipe ("minder zout"). Shown at the top of the
	recipe when there is one; otherwise a quiet button under the method, and a question when the
	last step is ticked off in cooking mode. Optional: nothing waits for it.
-->
<script lang="ts">
	import { relativeTime } from '#lib/format.ts';
	import { t } from '#lib/i18n/index.ts';
	import { MAX_NOTE_LENGTH } from '#lib/mutations.ts';

	interface Props {
		note: { text: string; by: string | null; at: string } | null;
		/** show: the note itself; add: a button to write one; prompt: the same after cooking */
		mode: 'show' | 'add' | 'prompt';
		onsave: (text: string | null) => void;
	}

	let { note, mode, onsave }: Props = $props();

	let editing = $state(false);
	let draft = $state('');
	const id = $props.id();

	function edit() {
		draft = note?.text ?? '';
		editing = true;
	}

	function save(text: string | null) {
		editing = false;
		if ((text?.trim() || null) !== (note?.text ?? null)) onsave(text?.trim() || null);
	}
</script>

{#if editing}
	<form
		class="note editing"
		onsubmit={(e) => {
			e.preventDefault();
			save(draft);
		}}
	>
		<label for="{id}-text"><strong>{t.recipes.note}</strong></label>
		<textarea
			id="{id}-text"
			bind:value={draft}
			maxlength={MAX_NOTE_LENGTH}
			rows="3"
			placeholder={t.recipes.notePlaceholder}
			{@attach (el: HTMLTextAreaElement) => el.focus()}></textarea>
		<small>{t.recipes.noteHint}</small>
		<div class="buttons">
			{#if note}
				<button type="button" class="plain" onclick={() => save(null)}>
					{t.recipes.noteClear}
				</button>
			{/if}
			<button type="button" class="plain" onclick={() => (editing = false)}>
				{t.recipes.noteCancel}
			</button>
			<button type="submit" class="save">{t.recipes.noteSave}</button>
		</div>
	</form>
{:else if mode === 'show' && note}
	<div class="note">
		<strong>{t.recipes.note}</strong>
		<p>{note.text}</p>
		<div class="foot">
			<small>{t.recipes.noteBy(note.by, relativeTime(note.at))}</small>
			<button type="button" class="plain" onclick={edit}>{t.recipes.noteEdit}</button>
		</div>
	</div>
{:else if mode === 'prompt'}
	<div class="note prompt">
		<p>{t.recipes.notePrompt}</p>
		<button type="button" class="add" onclick={edit}>{t.recipes.noteAdd}</button>
	</div>
{:else if mode === 'add'}
	<button type="button" class="add" onclick={edit}>{t.recipes.noteAdd}</button>
{/if}

<style>
	.note {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 12px 14px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border);
		background: var(--c-surface);
		font-size: 15px;
	}

	.note strong {
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--c-primary-dark);
	}

	.note p {
		margin: 0;
		white-space: pre-line;
	}

	.note.prompt {
		background: var(--c-primary-tint);
		border-color: var(--c-primary-border);
	}

	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	small {
		color: var(--c-muted);
		font-size: 13px;
	}

	textarea {
		width: 100%;
		padding: 10px 12px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		font: inherit;
		font-size: 16px;
		resize: vertical;
	}

	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 4px;
	}

	button {
		min-height: var(--touch);
		border-radius: var(--radius);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.plain {
		padding: 0 12px;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
	}

	.save {
		padding: 0 16px;
		border: 0;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.add {
		align-self: flex-start;
		padding: 0 14px;
		border: 1px dashed var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
	}
</style>

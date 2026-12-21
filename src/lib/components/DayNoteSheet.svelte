<!-- The note on a day of the week menu ("Grandma visits"): write, change or remove it. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { t } from '#lib/i18n/index.ts';
	import { MAX_DAY_NOTE_LENGTH } from '#lib/mutations.ts';
	import { dayLong, dayMonth, type IsoDate } from '#lib/week.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		date: IsoDate | undefined;
		/** the note there now; null = a new one */
		note: string | null;
		/** a new note starts with this (typed in the add sheet) */
		draft?: string;
		onclose: () => void;
		/** null removes the note */
		onsave: (note: string | null) => void;
	}

	let { open, date, note, draft = '', onclose, onsave }: Props = $props();
	let text = $state('');
	let field: HTMLInputElement | undefined = $state();

	// only on opening: a live update from another phone must not wipe what's being typed
	$effect(() => {
		if (!open) return;
		untrack(() => (text = note ?? draft));
		field?.focus();
	});

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		// an emptied note is a removed one
		if (text.trim() || note) onsave(text.trim() || null);
	}
</script>

<Sheet {open} {onclose} labelledby="day-note-title" size="compact">
	<form class="content" {onsubmit}>
		<header>
			<div>
				<h1 id="day-note-title">{t.week.dayNote.title}</h1>
				{#if date}<p class="sub">{dayLong(date)} {dayMonth(date)}</p>{/if}
			</div>
			<button type="button" class="link" onclick={onclose}>{t.sheet.close}</button>
		</header>
		<label>
			<span class="visually-hidden">{t.week.dayNote.add}</span>
			<input
				bind:this={field}
				bind:value={text}
				placeholder={t.week.dayNote.placeholder}
				maxlength={MAX_DAY_NOTE_LENGTH}
				autocomplete="off"
				enterkeyhint="done"
			/>
		</label>
		<button type="submit" class="primary" disabled={!text.trim() && !note}>
			{t.week.dayNote.save}
		</button>
		{#if note}
			<button type="button" class="clear" onclick={() => onsave(null)}>
				{t.week.dayNote.clear}
			</button>
		{/if}
	</form>
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 12px var(--gutter) 20px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
	}

	.sub {
		margin: 2px 0 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	.link {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	input {
		width: 100%;
		height: 48px;
		padding: 0 14px;
		border: 2px solid var(--c-primary);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		outline: 0;
	}

	.primary {
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
	}

	.primary:disabled {
		opacity: 0.5;
	}

	.clear {
		align-self: center;
		min-height: var(--touch);
		padding: 0 10px;
		border: 0;
		background: none;
		color: var(--c-warn);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}
</style>

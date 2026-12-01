<!--
	Put a recipe on the week menu: pick one of the next two weeks' days. Planning never adds
	ingredients; they wait on Nakijken like any planned meal.
-->
<script lang="ts">
	import { nl } from '#lib/i18n/nl.ts';
	import { addDays, dayLong, dayMonth, dayShort, toIsoDate, type IsoDate } from '#lib/week.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		/** the recipe's name */
		title: string;
		onclose: () => void;
		onpick: (date: IsoDate) => void;
	}

	let { open, title, onclose, onpick }: Props = $props();

	const DAYS = 14;
	// recomputed on open, so a sheet left open past midnight still starts today
	const today = $derived.by(() => {
		void open;
		return toIsoDate(new Date());
	});
	const days = $derived(Array.from({ length: DAYS }, (_, i) => addDays(today, i)));
</script>

<Sheet {open} {onclose} labelledby="plan-day-title" size="compact">
	<div class="content">
		<header>
			<div>
				<h1 id="plan-day-title">{nl.cook.planTitle}</h1>
				<p class="sub">{title}</p>
			</div>
			<button type="button" class="link" onclick={onclose}>{nl.sheet.close}</button>
		</header>
		<div class="days">
			{#each days as day, i (day)}
				<button
					type="button"
					class:today={i === 0}
					aria-label={i === 0 ? `${dayLong(day)}, ${nl.wheel.today}` : dayLong(day)}
					onclick={() => onpick(day)}
				>
					<span>{dayShort(day)}</span>
					<small>{i === 0 ? nl.wheel.today : dayMonth(day)}</small>
				</button>
			{/each}
		</div>
		<p class="hint">{nl.cook.planHint}</p>
	</div>
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 12px var(--gutter) 20px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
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

	.days {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 6px;
	}

	.days button {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-height: 52px;
		padding: 4px 0;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.days button.today {
		border-color: var(--c-primary);
		color: var(--c-primary-dark);
	}

	.days small {
		font-size: 11px;
		font-weight: 500;
		color: var(--c-muted);
	}

	.hint {
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}
</style>

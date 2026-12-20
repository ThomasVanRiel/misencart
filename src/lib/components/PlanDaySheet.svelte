<!--
	Put a recipe on the week menu: pick one of the next two weeks' days. Free days stand out;
	days that already have a meal are muted but can still be picked (meals stack). Planning never
	adds ingredients; they wait on Nakijken like any planned meal. With `onskip` (from the add
	sheet) the day is optional: skipping plans a one-off meal that is checked right away.
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { addDays, dayLong, dayMonth, dayShort, toIsoDate, type IsoDate } from '#lib/week.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		/** the recipe's name */
		title: string;
		onclose: () => void;
		onpick: (date: IsoDate) => void;
		/** offer "no day": the recipe goes on the list without a place on the menu */
		onskip?: () => void;
	}

	let { open, title, onclose, onpick, onskip }: Props = $props();

	const DAYS = 14;
	// recomputed on open, so a sheet left open past midnight still starts today
	const today = $derived.by(() => {
		void open;
		return toIsoDate(new Date());
	});
	const days = $derived(Array.from({ length: DAYS }, (_, i) => addDays(today, i)));

	/** what is already on the menu, by date; null until loaded (or offline: then no hints) */
	let taken = $state<Record<IsoDate, string[]> | null>(null);

	$effect(() => {
		if (!open) return;
		const from = today;
		let cancelled = false;
		taken = null;
		fetch(`/api/menu?from=${from}&days=${DAYS}`)
			.then((res) => (res.ok ? (res.json() as Promise<{ days: Record<IsoDate, string[]> }>) : null))
			.then((body) => {
				if (!cancelled && body) taken = body.days;
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	function label(day: IsoDate, i: number): string {
		const name = i === 0 ? `${dayLong(day)}, ${t.wheel.today}` : dayLong(day);
		const meals = taken?.[day];
		if (!taken) return name;
		return meals?.length ? `${name}: ${meals.join(', ')}` : `${name}, ${t.cook.planFree}`;
	}
</script>

<Sheet {open} {onclose} labelledby="plan-day-title" size="compact">
	<div class="content">
		<header>
			<div>
				<h1 id="plan-day-title">{t.cook.planTitle}</h1>
				<p class="sub">{title}</p>
			</div>
			<button type="button" class="link" onclick={onclose}>{t.sheet.close}</button>
		</header>
		<div class="days">
			{#each days as day, i (day)}
				{@const meals = taken?.[day]}
				<button
					type="button"
					class:today={i === 0}
					class:free={taken && !meals?.length}
					class:taken={!!meals?.length}
					aria-label={label(day, i)}
					title={meals?.join(', ')}
					onclick={() => onpick(day)}
				>
					<span>{dayShort(day)}</span>
					<small>{i === 0 ? t.wheel.today : dayMonth(day)}</small>
					<i class="dot" aria-hidden="true"></i>
				</button>
			{/each}
		</div>
		{#if taken}
			<p class="legend">
				<span><i class="swatch free" aria-hidden="true"></i>{t.cook.planFree}</span>
				<span><i class="swatch taken" aria-hidden="true"></i>{t.cook.planTaken}</span>
			</p>
		{/if}
		{#if onskip}
			<button type="button" class="skip" onclick={onskip}>{t.cook.planSkip}</button>
		{/if}
		<p class="hint">{t.cook.planHint}</p>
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

	.days button.free {
		border-color: var(--c-primary-border);
		background: var(--c-primary-tint);
	}

	.days button.taken {
		border-color: var(--c-border);
		background: var(--c-ground);
		color: var(--c-muted);
		font-weight: 500;
	}

	.dot {
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: transparent;
	}

	.days button.taken .dot {
		background: var(--c-control);
	}

	.days small {
		font-size: 11px;
		font-weight: 500;
		color: var(--c-muted);
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.swatch {
		width: 12px;
		height: 12px;
		border-radius: 3px;
		border: 1px solid var(--c-primary-border);
		background: var(--c-primary-tint);
	}

	.swatch.taken {
		border-color: var(--c-border);
		background: var(--c-ground);
	}

	.skip {
		min-height: var(--touch);
		padding: 0 16px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 15px;
		font-weight: 500;
		cursor: pointer;
	}

	.hint {
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}
</style>

<!--
	M14: a structured recipe planned for one cook, folded to one line ("Tijdlijn · ± 2 u 20")
	until tapped. One row per section; solid bars are work, dashed bars are waiting (the cook is
	free). Bars are a picture of the plan; the steps below stay the way to cook from.
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import type { Schedule } from '#lib/schedule.ts';
	import type { StructuredSection } from '#lib/structured.ts';

	interface Props {
		sections: StructuredSection[];
		plan: Schedule;
	}

	let { sections, plan }: Props = $props();
	let open = $state(false);
	const id = $props.id();

	const span = $derived(Math.max(1, ...[...plan.slots.values()].map((s) => s.end)));
	const lanes = $derived(
		sections
			.map((sec) => ({
				key: sec.key,
				name: sec.name,
				slots: sec.steps.map((st) => plan.slots.get(st.key)).filter((s) => !!s)
			}))
			.filter((l) => l.slots.length)
	);
	/** a tick every 15, 30 or 60 minutes, whichever gives about four */
	const ticks = $derived.by(() => {
		const every = span <= 60 ? 15 : span <= 150 ? 30 : 60;
		// no label squeezed against the right edge
		return Array.from({ length: Math.floor(span / every) + 1 }, (_, i) => i * every).filter(
			(m) => m === 0 || m <= span * 0.9
		);
	});
	const pct = (m: number) => `${(m / span) * 100}%`;
</script>

<div class="timeline">
	<button
		type="button"
		class="summary"
		aria-expanded={open}
		aria-controls="{id}-chart"
		onclick={() => (open = !open)}
	>
		<svg
			class="chev"
			class:open
			width="14"
			height="14"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.4"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M9 6l6 6-6 6" />
		</svg>
		<span>{t.cook.timeline}</span>
		{#if plan.total}<b>{t.cook.estimate(t.cook.minutes(plan.total))}</b>{/if}
	</button>

	{#if open}
		<div
			class="chart"
			id="{id}-chart"
			role="img"
			aria-label={plan.total ? t.cook.timelineLabel(t.cook.minutes(plan.total)) : t.cook.timeline}
		>
			{#each lanes as lane (lane.key)}
				<div class="lane">
					<span class="name">{lane.name}</span>
					<div class="track">
						{#each lane.slots as slot (slot.key)}
							<span
								class="bar"
								class:wait={slot.handsOff}
								class:unknown={slot.unknown}
								style:left={pct(slot.start)}
								style:width={slot.unknown ? '4px' : pct(slot.end - slot.start)}
							></span>
						{/each}
					</div>
				</div>
			{/each}
			<div class="axis" aria-hidden="true">
				{#each ticks as tick (tick)}
					<span style:left={pct(tick)}>{tick ? t.cook.minutes(tick) : '0'}</span>
				{/each}
			</div>
			<p class="legend" aria-hidden="true">
				<span class="key work"></span>{t.cook.timelineWork}
				<span class="key wait"></span>{t.cook.timelineWait}
			</p>
		</div>
	{/if}
</div>

<style>
	.timeline {
		border: 1px solid var(--c-border);
		border-radius: var(--radius);
		background: var(--c-surface);
	}

	.summary {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: var(--touch);
		padding: 0 14px;
		border: 0;
		background: none;
		color: var(--c-ink);
		font-size: 14px;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
	}

	.summary b {
		margin-left: auto;
		color: var(--c-primary-dark);
	}

	.chev {
		transition: transform 0.15s;
	}

	.chev.open {
		transform: rotate(90deg);
	}

	.chart {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 4px 14px 14px;
	}

	.lane {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.name {
		font-size: 12px;
		font-weight: 600;
		color: var(--c-muted-strong);
	}

	.track {
		position: relative;
		height: 14px;
		border-radius: 4px;
		background: var(--c-ground);
	}

	.bar {
		position: absolute;
		top: 0;
		bottom: 0;
		min-width: 3px;
		border-radius: 4px;
		background: var(--c-primary-fill);
	}

	.bar.wait {
		background: var(--c-primary-tint);
		border: 1.5px dashed var(--c-primary);
	}

	.bar.unknown {
		background: var(--c-muted);
	}

	.axis {
		position: relative;
		height: 16px;
		font-size: 11px;
		color: var(--c-muted);
	}

	.axis span {
		position: absolute;
		transform: translateX(-50%);
		white-space: nowrap;
	}

	.axis span:first-child {
		transform: none;
	}

	.legend {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.key {
		display: inline-block;
		width: 18px;
		height: 10px;
		border-radius: 3px;
	}

	.key.work {
		background: var(--c-primary-fill);
	}

	.key.wait {
		margin-left: 8px;
		background: var(--c-primary-tint);
		border: 1.5px dashed var(--c-primary);
	}
</style>

<!--
	Scroll wheel of upcoming days (dates are rarely far from today), plus a "Kalender…" button
	for the native date picker. Commits only when scrolling settles.
	Keyboard: the wheel is a listbox; arrow keys move one day.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import { addDays, dayMonth, dayShort, type IsoDate } from '#lib/week.ts';

	interface Props {
		/** first selectable day */
		from: IsoDate;
		/** how many days the wheel shows */
		span?: number;
		value: IsoDate | null;
		label: string;
		onchange: (date: IsoDate) => void;
	}

	let { from, span = 21, value, label, onchange }: Props = $props();

	const ROW = 40;
	const days = $derived(Array.from({ length: span }, (_, i) => addDays(from, i)));
	let wheel: HTMLDivElement | undefined = $state();
	let calendar: HTMLInputElement | undefined = $state();
	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	/** index under the centre line while scrolling */
	let centre = $state(0);

	const indexOf = (date: IsoDate | null) => {
		const i = date ? days.indexOf(date) : -1;
		return i >= 0 ? i : 0;
	};

	function scrollTo(i: number, smooth = true) {
		wheel?.scrollTo({ top: i * ROW, behavior: smooth ? 'smooth' : 'instant' });
	}

	onMount(() => {
		centre = indexOf(value);
		scrollTo(centre, false);
	});

	/** keyboard target while the wheel is still scrolling towards it */
	let keyTarget: number | null = null;

	/** only scrolling caused by the person counts (not positioning on open) */
	let touched = false;
	const touch = () => (touched = true);

	function settle() {
		if (!touched) return;
		clearTimeout(settleTimer);
		settleTimer = setTimeout(() => {
			const date = days[centre];
			if (date && date !== value) onchange(date);
		}, 180);
	}

	function onscroll() {
		if (!wheel) return;
		if (keyTarget !== null) {
			if (Math.abs(wheel.scrollTop - keyTarget * ROW) > 2) return settle();
			keyTarget = null;
		}
		centre = Math.max(0, Math.min(days.length - 1, Math.round(wheel.scrollTop / ROW)));
		settle();
	}

	function onkeydown(event: KeyboardEvent) {
		const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 7, PageUp: -7 }[event.key];
		if (!step) return;
		event.preventDefault();
		// presses add up even while the previous scroll is still animating
		centre = Math.max(0, Math.min(days.length - 1, centre + step));
		keyTarget = centre;
		scrollTo(centre);
		settle();
	}

	function openCalendar() {
		try {
			calendar?.showPicker();
		} catch {
			calendar?.focus();
			calendar?.click();
		}
	}

	const display = (date: IsoDate) =>
		date === from ? `${nl.wheel.today} ${dayMonth(date)}` : `${dayShort(date)} ${dayMonth(date)}`;
</script>

<div class="picker">
	<div class="wheel-wrap">
		<div
			bind:this={wheel}
			class="wheel"
			role="listbox"
			tabindex="0"
			aria-label={label}
			aria-activedescendant="day-{days[centre]}"
			{onscroll}
			onkeydown={(e) => {
				touch();
				onkeydown(e);
			}}
			onpointerdown={touch}
			ontouchstart={touch}
			onwheel={touch}
		>
			{#each days as date, i (date)}
				<!-- svelte-ignore a11y_click_events_have_key_events (keyboard handled on the listbox) -->
				<div
					id="day-{date}"
					class="day"
					role="option"
					tabindex="-1"
					aria-selected={i === centre}
					class:centre={i === centre}
					onclick={() => (i === centre ? onchange(date) : scrollTo(i))}
				>
					{display(date)}
				</div>
			{/each}
		</div>
		<div class="lens" aria-hidden="true"></div>
	</div>
	<button type="button" class="calendar" onclick={openCalendar}>{nl.wheel.calendar}</button>
	<input
		bind:this={calendar}
		class="native"
		type="date"
		min={from}
		value={value ?? ''}
		tabindex="-1"
		aria-hidden="true"
		onchange={(e) => e.currentTarget.value && onchange(e.currentTarget.value)}
	/>
</div>

<style>
	.picker {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.wheel-wrap {
		position: relative;
		flex: 1;
		max-width: 180px;
		height: 120px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		overflow: hidden;
	}

	.wheel {
		height: 100%;
		overflow-y: scroll;
		scroll-snap-type: y mandatory;
		scrollbar-width: none;
		padding: 40px 0;
		box-sizing: border-box;
		overscroll-behavior: contain;
		mask-image: linear-gradient(transparent, #000 30%, #000 70%, transparent);
	}

	.wheel::-webkit-scrollbar {
		display: none;
	}

	.wheel:focus-visible {
		outline: 2px solid var(--c-primary);
		outline-offset: -2px;
	}

	.day {
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		scroll-snap-align: center;
		font-size: 15px;
		color: var(--c-muted);
		cursor: pointer;
		user-select: none;
	}

	.day.centre {
		color: var(--c-ink);
		font-weight: 600;
	}

	.lens {
		position: absolute;
		left: 6px;
		right: 6px;
		top: 40px;
		height: 40px;
		border-radius: 8px;
		background: var(--c-primary-tint);
		mix-blend-mode: multiply;
		pointer-events: none;
	}

	.calendar {
		height: var(--touch);
		padding: 0 12px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	/* kept in the layout so showPicker() can anchor to it, but invisible */
	.native {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}
</style>

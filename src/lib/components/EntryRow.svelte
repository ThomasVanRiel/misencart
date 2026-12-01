<!--
	One row on the list. Tap the circle to tick, the name to edit. Take it off the list with the
	cross, or by swiping the row left.
-->
<script lang="ts">
	import { shortWeekday } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { formatQty } from '#lib/quantity.ts';
	import type { EntryView } from '#lib/types.ts';

	interface Props {
		entry: EntryView;
		/** a pause in the walk comes before this item */
		gapBefore?: boolean;
		ontick: () => void;
		onopen: () => void;
		onremove: () => void;
	}

	let { entry, gapBefore = false, ontick, onopen, onremove }: Props = $props();

	const SWIPE_PX = 90;
	let startX = 0;
	let startY = 0;
	let dx = $state(0);
	let swiping = false;
	let suppressClick = false;

	function down(e: PointerEvent) {
		if (e.pointerType === 'mouse') return;
		startX = e.clientX;
		startY = e.clientY;
		swiping = true;
		suppressClick = false;
		dx = 0;
	}

	function move(e: PointerEvent) {
		if (!swiping) return;
		const x = e.clientX - startX;
		const y = e.clientY - startY;
		// vertical scroll wins
		if (Math.abs(y) > 20 && Math.abs(y) > Math.abs(x)) {
			swiping = false;
			dx = 0;
			return;
		}
		dx = Math.min(0, x);
	}

	function up() {
		if (!swiping) return;
		swiping = false;
		if (dx < -8) suppressClick = true;
		if (dx < -SWIPE_PX) onremove();
		dx = 0;
	}

	/** a swipe ends with a click on whatever was under the finger: swallow it */
	function clickCapture(e: MouseEvent) {
		if (!suppressClick) return;
		suppressClick = false;
		e.stopPropagation();
		e.preventDefault();
	}
	const qty = $derived(formatQty(entry.qty));
	const source = $derived(
		[
			entry.meals.join(', '),
			entry.addedBy.length ? nl.list.addedBy(entry.addedBy) : '',
			entry.notBought
				? nl.list.notBoughtOn(
						shortWeekday(entry.notBought.at),
						entry.notBought.reason ? nl.shop.reasonsLower[entry.notBought.reason] : null
					)
				: ''
		]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<li class:pending={entry.pending} class:gap={gapBefore} aria-busy={entry.pending || undefined}>
	<div class="swipe-bg" aria-hidden="true" style:opacity={Math.min(1, -dx / SWIPE_PX)}>
		{nl.list.swipeRemove}
	</div>
	<div
		class="slide"
		role="presentation"
		style:transform={dx ? `translateX(${dx}px)` : undefined}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={() => ((swiping = false), (dx = 0))}
		onclickcapture={clickCapture}
	>
		<button type="button" class="tick" aria-label={nl.list.tick(entry.name)} onclick={ontick}>
			<span class="circle" aria-hidden="true"></span>
		</button>
		<button type="button" class="body" aria-label={nl.list.edit(entry.name)} onclick={onopen}>
			<span class="name">
				{entry.name}{#if qty}&nbsp;<b>{qty}</b>{/if}
			</span>
			{#if source}<span class="sub">{source}</span>{/if}
		</button>
		<button type="button" class="remove" aria-label={nl.list.remove(entry.name)} onclick={onremove}>
			<svg
				width="16"
				height="16"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<path d="M6 6l12 12M18 6L6 18" />
			</svg>
		</button>
	</div>
</li>

<style>
	li {
		position: relative;
		overflow: hidden;
		border-bottom: 1px solid var(--c-border);
	}

	.swipe-bg {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		padding-right: 18px;
		background: var(--c-warn-fill);
		color: var(--c-on-fill);
		font-weight: 600;
		opacity: 0;
		pointer-events: none;
	}

	.slide {
		position: relative;
		display: flex;
		align-items: stretch;
		min-height: 52px;
		background: var(--c-surface);
		touch-action: pan-y;
		transition: transform 120ms ease-out;
	}

	li:last-child {
		border-bottom: 0;
	}

	.gap {
		border-top: 6px solid var(--c-ground);
	}

	.pending {
		opacity: 0.7;
	}

	button {
		border: 0;
		background: none;
		cursor: pointer;
		text-align: left;
	}

	.tick {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 50px;
		padding-left: 4px;
	}

	.circle {
		width: 22px;
		height: 22px;
		border-radius: 12px;
		border: 1.5px solid var(--c-control);
	}

	.tick:hover .circle {
		border-color: var(--c-primary);
	}

	.body {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 1px;
		padding: 6px 0;
		font-size: 15px;
	}

	b {
		font-weight: 600;
	}

	.remove {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		color: var(--c-muted);
	}

	.remove:hover {
		color: var(--c-warn);
	}

	.sub {
		font-size: 12px;
		color: var(--c-muted);
	}

	@media (prefers-reduced-motion: reduce) {
		.slide {
			transition: none;
		}
	}
</style>

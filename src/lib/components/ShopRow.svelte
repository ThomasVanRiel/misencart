<!--
	One row in shop mode. Tap to tick (stays in place, struck through); tap again to untick.
	Swipe left for "Niet gekocht", with optional reason chips. Keyboard users get a focusable
	"niet gekocht" button.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { nl } from '#lib/i18n/nl.ts';
	import { NOT_BOUGHT_REASONS, type NotBoughtReason } from '#lib/mutations.ts';
	import { formatQty } from '#lib/quantity.ts';
	import type { EntryView } from '#lib/types.ts';

	interface Props {
		entry: EntryView;
		sub: string;
		gapBefore?: boolean;
		ontoggle: () => void;
		onnotbought: (reason: NotBoughtReason | null) => void;
		onundo: () => void;
		/** long press: e.g. to add a date */
		onlongpress?: () => void;
		/** extra content under the row (date chips) */
		extra?: Snippet;
		/** added to the list during this trip */
		isNew?: boolean;
	}

	let {
		entry,
		sub,
		gapBefore = false,
		ontoggle,
		onnotbought,
		onundo,
		onlongpress,
		extra,
		isNew = false
	}: Props = $props();
	const LONG_PRESS_MS = 550;
	let pressTimer: ReturnType<typeof setTimeout> | undefined;

	const SWIPE_PX = 70;
	let startX = 0;
	let startY = 0;
	let dx = $state(0);
	let swiping = false;
	let suppressClick = false;

	const qty = $derived(formatQty(entry.qty));
	const bought = $derived(entry.status === 'bought');
	const notBought = $derived(entry.status === 'not_bought');

	function down(e: PointerEvent) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		startX = e.clientX;
		startY = e.clientY;
		swiping = true;
		dx = 0;
		clearTimeout(pressTimer);
		if (onlongpress) {
			pressTimer = setTimeout(() => {
				swiping = false;
				suppressClick = true;
				onlongpress();
			}, LONG_PRESS_MS);
		}
	}

	function move(e: PointerEvent) {
		if (!swiping) return;
		const x = e.clientX - startX;
		const y = e.clientY - startY;
		if (Math.abs(x) > 10 || Math.abs(y) > 10) clearTimeout(pressTimer);
		// vertical scroll wins
		if (Math.abs(y) > 20 && Math.abs(y) > Math.abs(x)) {
			swiping = false;
			dx = 0;
			return;
		}
		dx = Math.min(0, x);
	}

	function up() {
		clearTimeout(pressTimer);
		if (!swiping) return;
		swiping = false;
		if (dx < -SWIPE_PX) {
			suppressClick = true;
			if (!notBought) onnotbought(null);
		} else if (dx < -8) {
			suppressClick = true;
		}
		dx = 0;
	}

	function click() {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		ontoggle();
	}
</script>

<li class:gap={gapBefore} class:nb={notBought} aria-busy={entry.pending || undefined}>
	<div class="swipe-bg" aria-hidden="true" style:opacity={Math.min(1, -dx / SWIPE_PX)}>
		{nl.shop.notBoughtRow.split(' · ')[0]}
	</div>
	<button
		type="button"
		class="row"
		aria-pressed={bought}
		aria-label={bought ? nl.shop.untickLabel(entry.name) : nl.shop.tickLabel(entry.name)}
		style:transform={dx ? `translateX(${dx}px)` : undefined}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={() => (clearTimeout(pressTimer), (swiping = false), (dx = 0))}
		oncontextmenu={(e) => onlongpress && e.preventDefault()}
		onclick={click}
	>
		{#if bought}
			<span class="mark on" aria-hidden="true">
				<svg
					width="16"
					height="16"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="3"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="M5 12l5 5L20 7" />
				</svg>
			</span>
		{:else if notBought}
			<span class="mark no" aria-hidden="true">–</span>
		{:else}
			<span class="mark off" aria-hidden="true"></span>
		{/if}
		<span class="t">
			<!-- prettier-ignore -->
			<span class:done={bought}>{entry.name}{#if qty}&nbsp;{qty}{/if}{#if isNew && !bought}<span class="new">{nl.shop.newOnList}</span>{/if}</span>
			{#if notBought}
				<span class="s warn">{nl.shop.notBoughtRow}</span>
			{:else if sub && !bought}
				<span class="s">{sub}</span>
			{/if}
		</span>
	</button>
	{#if notBought}
		<button type="button" class="undo" onclick={onundo}>{nl.shop.undo}</button>
		<div class="why">
			<span>{nl.shop.why}</span>
			<div class="chips">
				{#each NOT_BOUGHT_REASONS as reason (reason)}
					<button
						type="button"
						aria-pressed={entry.notBought?.reason === reason}
						onclick={() => onnotbought(entry.notBought?.reason === reason ? null : reason)}
					>
						{nl.shop.reasons[reason]}
					</button>
				{/each}
			</div>
		</div>
	{:else if !bought}
		<button type="button" class="kb" onclick={() => onnotbought(null)}>
			{nl.shop.markNotBought(entry.name)}
		</button>
	{/if}
	{@render extra?.()}
</li>

<style>
	li {
		position: relative;
		display: grid;
		grid-template-columns: 1fr auto;
		border-bottom: 1px solid var(--c-border);
		background: var(--c-surface);
		overflow: hidden;
	}

	li:last-child {
		border-bottom: 0;
	}

	li.gap {
		border-top: 8px solid var(--c-ground);
	}

	li.nb {
		background: var(--c-warn-tint);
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

	.row {
		position: relative;
		grid-column: 1 / -1;
		grid-row: 1;
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		min-height: 58px;
		padding: 6px 16px;
		border: 0;
		background: inherit;
		text-align: left;
		touch-action: pan-y;
		user-select: none;
		cursor: pointer;
		transition: transform 120ms ease-out;
	}

	.nb .row {
		grid-column: 1;
		padding-right: 0;
	}

	.mark {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border-radius: 15px;
	}

	.off {
		border: 2px solid var(--c-control);
	}

	.on {
		background: var(--c-primary-border);
		color: var(--c-primary-dark);
	}

	.no {
		border: 2px dashed var(--c-warn);
		color: var(--c-warn);
		font-weight: 700;
	}

	.t {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 18px;
		font-weight: 500;
		min-width: 0;
	}

	.new {
		display: inline-block;
		margin-left: 8px;
		padding: 2px 7px;
		border-radius: 6px;
		background: var(--c-info-tint);
		color: var(--c-info);
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		vertical-align: 2px;
	}

	.done {
		color: var(--c-muted);
		text-decoration: line-through;
		font-weight: 400;
	}

	.s {
		font-size: 13px;
		font-weight: 400;
		color: var(--c-muted);
	}

	.s.warn {
		color: var(--c-warn-ink);
	}

	.undo {
		grid-column: 2;
		grid-row: 1;
		align-self: center;
		min-height: var(--touch);
		padding: 0 16px;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.why {
		grid-column: 1 / -1;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 0 16px 12px 58px;
		font-size: 12px;
		color: var(--c-warn-ink);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chips button {
		height: 40px;
		padding: 0 12px;
		border-radius: 20px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	.chips button[aria-pressed='true'] {
		border-color: var(--c-warn);
		color: var(--c-warn);
		font-weight: 600;
	}

	/* visible only when focused with the keyboard */
	.kb {
		position: absolute;
		right: 8px;
		top: 50%;
		transform: translateY(-50%);
		height: 40px;
		padding: 0 12px;
		border: 1px solid var(--c-warn);
		border-radius: 20px;
		background: var(--c-surface);
		color: var(--c-warn);
		font-size: 13px;
		font-weight: 600;
		opacity: 0;
		pointer-events: none;
	}

	.kb:focus-visible {
		opacity: 1;
		pointer-events: auto;
	}

	@media (prefers-reduced-motion: reduce) {
		.row {
			transition: none;
		}
	}
</style>

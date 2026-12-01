<!--
	Round day badge on the week menu ("DI"). With `onadd` it is a button that adds a meal to that
	day and carries a small + on its rim; `empty` draws it dashed (nothing planned yet); without
	either it is a plain label (carry-over rows).
-->
<script lang="ts">
	interface Props {
		label: string;
		today?: boolean;
		empty?: boolean;
		/** accessible name of the add button */
		addLabel?: string;
		onadd?: () => void;
	}

	let { label, today = false, empty = false, addLabel, onadd }: Props = $props();
</script>

{#if onadd}
	<button type="button" class="badge" aria-label={addLabel} onclick={onadd}>
		<span class="disc" class:today class:empty>{label}</span>
		{#if !empty}
			<span class="nub" aria-hidden="true">
				<svg
					width="9"
					height="9"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="3.6"
					stroke-linecap="round"
				>
					<path d="M12 5v14M5 12h14" />
				</svg>
			</span>
		{/if}
	</button>
{:else}
	<span class="badge">
		<span class="disc" class:today class:empty>{label}</span>
	</span>
{/if}

<style>
	/* 44 px hit area around a 38 px disc */
	.badge {
		position: relative;
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
	}

	span.badge {
		cursor: default;
	}

	.disc {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: var(--c-primary-tint);
		color: var(--c-primary-dark);
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	.disc.today {
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.disc.empty {
		background: none;
		border: 1.5px dashed var(--c-control);
		color: var(--c-muted);
	}

	.disc.today.empty {
		border-color: var(--c-primary);
		color: var(--c-primary-dark);
	}

	/* on the rim at 4–5 o'clock, clear of the letters */
	.nub {
		position: absolute;
		right: -3px;
		bottom: -3px;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 13px;
		height: 13px;
		border-radius: 50%;
		border: 2px solid var(--c-surface);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		box-sizing: content-box;
	}

	.badge:hover .disc:not(.today) {
		background: var(--c-primary-tint-strong);
	}
</style>

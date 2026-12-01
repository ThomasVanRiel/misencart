<script lang="ts">
	import { formatQty } from '#lib/quantity.ts';

	interface Props {
		name: string;
		sub: string;
		qty: import('#lib/quantity.ts').Qty;
		checked: boolean;
		/** orange tick: marked as "op" in the "Wellicht in huis" group */
		warn?: boolean;
		ontoggle: () => void;
	}

	let { name, sub, qty, checked, warn = false, ontoggle }: Props = $props();
	const amount = $derived(formatQty(qty).replace(/^×/, ''));
</script>

<li>
	<button type="button" aria-pressed={checked} onclick={ontoggle}>
		{#if checked}
			<span class="on" class:warn aria-hidden="true">
				<svg
					width="14"
					height="14"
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
		{:else}
			<span class="off" aria-hidden="true"></span>
		{/if}
		<span class="t">
			<span>{name}</span>
			{#if sub}<span class="s">{sub}</span>{/if}
		</span>
		{#if amount}<span class="q" class:muted={!checked}>{amount}</span>{/if}
	</button>
</li>

<style>
	li {
		border-bottom: 1px solid var(--c-border);
	}

	li:last-child {
		border-bottom: 0;
	}

	button {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 52px;
		padding: 6px 14px;
		border: 0;
		background: none;
		text-align: left;
		font-size: 15px;
		cursor: pointer;
	}

	.on {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		border-radius: 12px;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.on.warn {
		background: var(--c-warn-fill);
	}

	.off {
		flex: none;
		width: 22px;
		height: 22px;
		margin: 1px;
		border-radius: 12px;
		border: 1.5px solid var(--c-control);
	}

	.t {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}

	.s {
		font-size: 12px;
		color: var(--c-muted);
	}

	.q {
		flex: none;
		font-size: 14px;
		font-weight: 600;
	}

	.q.muted {
		color: var(--c-muted);
	}
</style>

<script lang="ts">
	import { toasts } from '#lib/client/toast.svelte.ts';
</script>

<div class="region" aria-live="polite">
	{#if toasts.current}
		{@const t = toasts.current}
		<div class="toast">
			<span>{t.message}</span>
			{#if t.action}
				<button
					type="button"
					onclick={() => {
						t.action?.run();
						toasts.dismiss();
					}}
				>
					{t.action.label}
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.region {
		position: fixed;
		inset: auto 0 calc(var(--tabbar-h) + var(--safe-bottom) + 12px) 0;
		z-index: 30;
		display: flex;
		justify-content: center;
		padding: 0 var(--gutter);
		pointer-events: none;
	}

	.toast {
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: 520px;
		width: 100%;
		min-height: 48px;
		padding: 4px 6px 4px 16px;
		border-radius: var(--radius);
		background: var(--c-inverse);
		color: var(--c-on-inverse);
		font-size: 14px;
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.18);
		animation: rise 160ms ease-out;
	}

	span {
		flex: 1;
	}

	button {
		min-height: var(--touch);
		padding: 0 12px;
		border: 0;
		border-radius: 8px;
		background: none;
		color: var(--c-on-inverse-accent);
		font-weight: 600;
		cursor: pointer;
	}

	@keyframes rise {
		from {
			transform: translateY(8px);
			opacity: 0;
		}
	}
</style>

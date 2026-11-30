<!-- Simple centred frame for setup, login and the member picker. -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		intro?: string;
		children: Snippet;
	}

	let { title, intro, children }: Props = $props();
</script>

<main>
	<div class="logo" aria-hidden="true">
		<svg viewBox="0 0 32 32">
			<rect width="32" height="32" rx="8" fill="currentColor" /><path
				d="M12 10h11M12 16h11M12 22h11"
				stroke="#fff"
				stroke-width="2.4"
				stroke-linecap="round"
			/><circle cx="8" cy="10" r="1.6" fill="#fff" /><circle
				cx="8"
				cy="16"
				r="1.6"
				fill="#fff"
			/><circle cx="8" cy="22" r="1.6" fill="#fff" />
		</svg>
	</div>
	<h1>{title}</h1>
	{#if intro}<p class="intro">{intro}</p>{/if}
	{@render children()}
</main>

<style>
	main {
		max-width: 420px;
		margin: 0 auto;
		padding: 48px var(--gutter) 32px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.logo {
		width: 48px;
		height: 48px;
		color: var(--c-primary);
	}

	.intro {
		margin: 0;
		color: var(--c-muted);
	}

	main :global(form) {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	main :global(label) {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
	}

	main :global(input) {
		height: 48px;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 16px;
		font-weight: 400;
	}

	main :global(input:focus) {
		outline: 0;
		border: 2px solid var(--c-primary);
		padding: 0 13px;
	}

	main :global(.hint) {
		font-size: 12px;
		font-weight: 400;
		color: var(--c-muted);
	}

	main :global(.error) {
		margin: 0;
		padding: 10px 14px;
		border-radius: var(--radius);
		background: var(--c-warn-tint);
		border: 1px solid var(--c-warn-border);
		color: var(--c-warn);
		font-size: 14px;
	}

	main :global(.primary) {
		height: 52px;
		border: 0;
		border-radius: var(--radius-lg);
		background: var(--c-primary);
		color: #fff;
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
	}

	main :global(.secondary) {
		min-height: 48px;
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}
</style>

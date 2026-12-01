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
			<rect width="32" height="32" rx="8" fill="currentColor" />
			<path
				d="M11 13.5 14.5 7M21 13.5 17.5 7"
				fill="none"
				stroke="#fff"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<rect x="5.5" y="12.5" width="21" height="3.6" rx="1.8" fill="#fff" />
			<path
				d="M7.6 17.4h16.8l-1.5 6.9a2.2 2.2 0 0 1-2.15 1.7h-9.5a2.2 2.2 0 0 1-2.15-1.7z"
				fill="#fff"
			/>
			<path
				d="M12.6 19.6v3.8M16 19.6v3.8M19.4 19.6v3.8"
				stroke="currentColor"
				stroke-width="1.7"
				stroke-linecap="round"
			/>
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
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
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

<!-- Keyboard shortcuts (large screen, or a phone with a keyboard). Handled in the (tabs) layout. -->
<script lang="ts">
	import { nl } from '#lib/i18n/nl.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		onclose: () => void;
	}

	let { open, onclose }: Props = $props();
</script>

<Sheet {open} {onclose} labelledby="keys-title" size="compact">
	<div class="content">
		<header>
			<h1 id="keys-title">{nl.desk.keysTitle}</h1>
			<button type="button" class="link" onclick={onclose}>{nl.desk.close}</button>
		</header>
		<dl>
			{#each nl.desk.keys as [key, label] (key)}
				<div>
					<dt><kbd>{key}</kbd></dt>
					<dd>{label}</dd>
				</div>
			{/each}
		</dl>
	</div>
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 12px var(--gutter) 24px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	h1 {
		font-size: 22px;
	}

	.link {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	dl {
		margin: 0;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		border-radius: var(--radius-lg);
	}

	dl div {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 44px;
		padding: 4px 14px;
		border-bottom: 1px solid var(--c-border);
	}

	dl div:last-child {
		border-bottom: 0;
	}

	dt {
		width: 48px;
	}

	dd {
		margin: 0;
		font-size: 14px;
	}

	kbd {
		padding: 2px 8px;
		border: 1px solid var(--c-border-strong);
		border-bottom-width: 2px;
		border-radius: 5px;
		background: var(--c-surface);
		font: 600 12px var(--font-body);
	}
</style>

<!-- Top-right round button with the member's initial: who this phone is, and the way to settings. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { t } from '#lib/i18n/index.ts';

	interface Props {
		name: string | null;
	}

	let { name }: Props = $props();
	const initial = $derived((name ?? '?').trim().charAt(0).toLocaleUpperCase('nl') || '?');
</script>

<a class="account" href={resolve('/settings')} aria-label={t.settings.open(name ?? '')}>
	<span aria-hidden="true">{initial}</span>
</a>

<style>
	.account {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
		border-radius: 22px;
		background: var(--c-primary-tint);
		border: 1px solid var(--c-primary-border);
		color: var(--c-primary-dark);
		font-size: 17px;
		font-weight: 600;
		text-decoration: none;
	}

	.account:hover {
		background: var(--c-primary-tint-strong);
		color: var(--c-primary-dark);
	}
</style>

<script lang="ts">
	import { resolve } from '$app/paths';
	import { nl } from '#lib/i18n/nl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<h1>{nl.recipes.title}</h1>
<p class="soon">{nl.recipes.comingSoon}</p>

<p class="device">
	{nl.auth.thisDevice(data.me ?? '')} · <a href={resolve('/who')}>{nl.auth.change}</a>
</p>

<style>
	.soon {
		margin: 0;
		color: var(--c-muted);
	}

	.device {
		margin: 24px 0 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	.device a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
	}
</style>

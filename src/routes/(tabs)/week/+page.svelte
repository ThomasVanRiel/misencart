<script lang="ts">
	import { nl } from '#lib/i18n/nl.ts';
</script>

<header>
	<h1>{nl.week.title}</h1>
	<p class="sub">{nl.week.visibleToFamily}</p>
</header>
<p class="soon">{nl.week.comingSoon}</p>

<style>
	.sub {
		margin: 4px 0 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	.soon {
		margin: 0;
		color: var(--c-muted);
	}
</style>

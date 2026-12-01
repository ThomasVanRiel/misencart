<script lang="ts">
	import { page } from '$app/state';
	import AccountButton from '#lib/components/AccountButton.svelte';
	import ListPanel from '#lib/components/ListPanel.svelte';
	import { t } from '#lib/i18n/index.ts';
</script>

<div class="title-row">
	<h1>{t.list.title}</h1>
	<AccountButton name={page.data.me ?? null} />
</div>

<ListPanel />

<style>
	.title-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
	}
</style>

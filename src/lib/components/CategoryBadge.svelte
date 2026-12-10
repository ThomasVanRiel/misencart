<!-- A product's category: a small, quiet label in the category's colour. -->
<script lang="ts">
	import type { CategoryView } from '#lib/types.ts';

	let { category }: { category: CategoryView } = $props();
</script>

<span class="badge" style:--hue={category.hue}>{category.name}</span>

<style>
	.badge {
		flex: none;
		max-width: 96px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding: 1px 6px;
		border-radius: 4px;
		background: hsl(var(--hue) var(--cat-s) var(--cat-bg-l));
		color: hsl(var(--hue) var(--cat-s) var(--cat-ink-l));
		font-size: 11px;
		font-weight: 500;
		line-height: 16px;
	}
</style>

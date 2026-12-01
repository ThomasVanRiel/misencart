<!--
	A recipe's icon: a Lucide food icon in ink over a soft colour dot, set slightly off-centre
	like an off-register print. The dot's colour follows the icon's family (recipe-icons.ts).
-->
<script lang="ts">
	import {
		Beef,
		CakeSlice,
		Carrot,
		CookingPot,
		Croissant,
		Drumstick,
		Egg,
		Fish,
		Flame,
		Ham,
		Hamburger,
		IceCreamBowl,
		LeafyGreen,
		Milk,
		Pizza,
		Salad,
		Sandwich,
		Shrimp,
		Soup,
		Utensils,
		Wheat
	} from '@lucide/svelte';
	import { iconColours, type RecipeIcon } from '#lib/recipe-icons.ts';

	interface Props {
		icon: RecipeIcon;
		/** px */
		size?: number;
	}

	let { icon, size = 20 }: Props = $props();

	const COMPONENTS = {
		utensils: Utensils,
		soup: Soup,
		salad: Salad,
		'leafy-green': LeafyGreen,
		carrot: Carrot,
		wheat: Wheat,
		pizza: Pizza,
		sandwich: Sandwich,
		hamburger: Hamburger,
		beef: Beef,
		ham: Ham,
		drumstick: Drumstick,
		fish: Fish,
		shrimp: Shrimp,
		egg: Egg,
		'cooking-pot': CookingPot,
		croissant: Croissant,
		'cake-slice': CakeSlice,
		'ice-cream-bowl': IceCreamBowl,
		milk: Milk,
		flame: Flame
	} satisfies Record<RecipeIcon, unknown>;

	const Icon = $derived(COMPONENTS[icon]);
	const colours = $derived(iconColours(icon));
</script>

<span class="ri" style:--size="{size}px" style:--dot={colours.dot} aria-hidden="true">
	<Icon {size} strokeWidth={1.8} />
</span>

<style>
	.ri {
		position: relative;
		flex: none;
		display: inline-flex;
		width: var(--size);
		height: var(--size);
		color: var(--c-ink);
	}

	/* the colour dot, nudged down and right */
	.ri::before {
		content: '';
		position: absolute;
		left: 23%;
		top: 23%;
		width: 66%;
		height: 66%;
		border-radius: 50%;
		background: var(--dot);
		opacity: 0.6;
	}

	.ri :global(svg) {
		position: relative;
	}
</style>

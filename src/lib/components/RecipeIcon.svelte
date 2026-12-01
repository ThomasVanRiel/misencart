<!--
	A recipe's icon: a Lucide food icon in ink over a soft colour dot, set slightly off-centre
	like an off-register print. The dot's colour follows the icon's family (recipe-icons.ts).
-->
<script lang="ts">
	import {
		Apple,
		Avocado,
		Bacon,
		Bean,
		Beef,
		BowlChopsticks,
		Broccoli,
		Cake,
		CakeSlice,
		Carrot,
		Cheese,
		Cherry,
		Citrus,
		Cookie,
		CookingPot,
		Croissant,
		Cupcake,
		Dessert,
		Donut,
		Drumstick,
		Egg,
		EggFried,
		Fish,
		Flame,
		Ham,
		Hamburger,
		IceCreamBowl,
		IceCreamCone,
		LeafyGreen,
		Milk,
		Nut,
		Pizza,
		Salad,
		Sandwich,
		Shrimp,
		Soup,
		Sprout,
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

	const LUCIDE = {
		utensils: Utensils,
		soup: Soup,
		salad: Salad,
		'cooking-pot': CookingPot,
		pizza: Pizza,
		sandwich: Sandwich,
		hamburger: Hamburger,
		'bowl-chopsticks': BowlChopsticks,
		flame: Flame,
		croissant: Croissant,
		wheat: Wheat,
		'leafy-green': LeafyGreen,
		broccoli: Broccoli,
		carrot: Carrot,
		avocado: Avocado,
		bean: Bean,
		sprout: Sprout,
		beef: Beef,
		ham: Ham,
		bacon: Bacon,
		drumstick: Drumstick,
		fish: Fish,
		shrimp: Shrimp,
		egg: Egg,
		'egg-fried': EggFried,
		milk: Milk,
		cheese: Cheese,
		apple: Apple,
		citrus: Citrus,
		cherry: Cherry,
		'cake-slice': CakeSlice,
		cake: Cake,
		cupcake: Cupcake,
		cookie: Cookie,
		donut: Donut,
		dessert: Dessert,
		'ice-cream-bowl': IceCreamBowl,
		'ice-cream-cone': IceCreamCone,
		nut: Nut
	} as const;

	/**
	 * Foods Lucide doesn't draw, in its style: 24 × 24, round caps and joins, same stroke.
	 * Path data only, so they render exactly like the Lucide ones.
	 */
	const CUSTOM: Record<Exclude<RecipeIcon, keyof typeof LUCIDE>, string[]> = {
		// spaghetti twirled on a fork
		pasta: [
			'M10 2v4',
			'M12 2v4',
			'M14 2v4',
			'M10 6a2 2 0 0 0 4 0',
			'M12 8v1',
			'M7 11c0-1.1 2.24-2 5-2s5 .9 5 2-2.24 2-5 2-5-.9-5-2z',
			'M5.5 15.5c0-1.66 2.91-3 6.5-3s6.5 1.34 6.5 3-2.91 3-6.5 3-6.5-1.34-6.5-3z',
			'M8.5 18c-.6 1.6-1.6 2.8-3.5 3.5',
			'M15 18.3c.4 1.4 1.3 2.5 3 3.2'
		],
		// a sauce boat with a drip at the spout
		sauce: [
			'M4 10h11c2 0 3.6-1 5-3 0 5-3.6 9-9 9H9a5 5 0 0 1-5-5z',
			'M4 11.5c-1.4 0-2-.8-2-1.8S2.8 8 4 8.5',
			'M7 16l-1 4h10l-1-4',
			'M20 10v2'
		],
		potato: [
			'M6.4 7.6c2-3.1 7.6-4.1 11.1-1.6s3.6 8.1 1 11.1-8.9 3.6-12 1.1-2.3-7.5-.1-10.6z',
			'M10 9h.01',
			'M15 11h.01',
			'M11 15h.01'
		],
		fries: [
			'M5 11h14l-1.5 10h-11z',
			'M8 11V5',
			'M11 11V3',
			'M14 11V4',
			'M17 11V6',
			'M9 15a3 3 0 0 0 6 0'
		],
		tomato: [
			'M19.5 14a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z',
			'M12 6.5V3',
			'M12 6.5c-1-1.6-2.6-2.2-4.5-1.7',
			'M12 6.5c1-1.6 2.6-2.2 4.5-1.7'
		],
		pepper: [
			'M17 7c-3 0-5 2-6.5 5S6.5 18 3 19c4 2.5 9.5.5 12.5-3.5S18.5 9 17 7z',
			'M17 7c0-2 1-3.5 3.5-4.5',
			'M15 7.5c.5 1 1.5 1.5 3 1'
		],
		mushroom: [
			'M3 12c0-4.4 4-8 9-8s9 3.6 9 8z',
			'M9 12v6a3 3 0 0 0 6 0v-6',
			'M9 8h.01',
			'M14 7h.01'
		],
		onion: [
			'M12 21c-4 0-7-2.5-7-6 0-4 4-6 7-10 3 4 7 6 7 10 0 3.5-3 6-7 6z',
			'M12 9c-1.5 2-2.5 4-2.5 6.5',
			'M12 9c1.5 2 2.5 4 2.5 6.5',
			'M10 21l-1 1.5',
			'M14 21l1 1.5'
		]
	};

	const Icon = $derived(icon in LUCIDE ? LUCIDE[icon as keyof typeof LUCIDE] : null);
	const paths = $derived(icon in CUSTOM ? CUSTOM[icon as keyof typeof CUSTOM] : []);
	const colours = $derived(iconColours(icon));
</script>

<span class="ri" style:--size="{size}px" style:--dot={colours.dot} aria-hidden="true">
	{#if Icon}
		<Icon {size} strokeWidth={1.8} />
	{:else}
		<svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			{#each paths as d (d)}<path {d} />{/each}
		</svg>
	{/if}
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

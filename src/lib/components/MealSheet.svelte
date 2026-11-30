<!-- Details of a planned meal: move to another day, mark made / not made, remove. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { nl } from '#lib/i18n/nl.ts';
	import type { MealView } from '#lib/types.ts';
	import { dayLong, dayShort, type IsoDate } from '#lib/week.ts';
	import Sheet from './Sheet.svelte';

	interface Props {
		open: boolean;
		meal: MealView | undefined;
		days: IsoDate[];
		today: IsoDate;
		onclose: () => void;
		onmove: (date: IsoDate) => void;
		onmark: (status: MealView['status']) => void;
		onremove: () => void;
	}

	let { open, meal, days, today, onclose, onmove, onmark, onremove }: Props = $props();
	const statuses = [
		['planned', nl.week.mealSheet.planned],
		['made', nl.week.made],
		['skipped', nl.week.skipped]
	] as const;
</script>

<Sheet {open} {onclose} labelledby="meal-sheet-title" size="compact">
	{#if meal}
		<div class="content">
			<header>
				<div>
					<h1 id="meal-sheet-title">{meal.title}</h1>
					<p class="sub">
						{meal.date ? dayLong(meal.date) : ''}{#if meal.addedBy}
							· {nl.week.mealSheet.addedBy(meal.addedBy)}{/if}
					</p>
				</div>
				<button type="button" class="link" onclick={onclose}>{nl.sheet.close}</button>
			</header>

			<section>
				<h2>{nl.week.mealSheet.moveTo}</h2>
				<div class="chips">
					{#each days as day (day)}
						<button
							type="button"
							aria-pressed={meal.date === day}
							class:today={day === today}
							aria-label={dayLong(day)}
							onclick={() => onmove(day)}
						>
							{dayShort(day)}
						</button>
					{/each}
				</div>
			</section>

			<section>
				<h2>{nl.week.mealSheet.status}</h2>
				<div class="chips">
					{#each statuses as [value, label] (value)}
						<button
							type="button"
							aria-pressed={meal.status === value}
							onclick={() => onmark(value)}
						>
							{label}
						</button>
					{/each}
				</div>
			</section>

			{#if meal.recipeId}
				<a class="secondary" href={resolve('/recipes/[id]', { id: String(meal.recipeId) })}>
					{nl.week.mealSheet.recipe}
				</a>
			{/if}
			<button type="button" class="remove" onclick={onremove}>{nl.week.mealSheet.remove}</button>
		</div>
	{/if}
</Sheet>

<style>
	.content {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 12px var(--gutter) 20px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
	}

	.sub {
		margin: 2px 0 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	.link {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.chips button {
		min-width: 44px;
		height: 44px;
		padding: 0 12px;
		border-radius: 22px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.chips button.today {
		color: var(--c-primary-dark);
	}

	.chips button[aria-pressed='true'] {
		border-color: var(--c-ink);
		background: var(--c-ink);
		color: #fff;
	}

	.secondary {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 48px;
		border-radius: var(--radius);
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 15px;
		font-weight: 600;
		text-decoration: none;
	}

	.remove {
		align-self: center;
		min-height: var(--touch);
		padding: 0 10px;
		border: 0;
		background: none;
		color: var(--c-warn);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}
</style>

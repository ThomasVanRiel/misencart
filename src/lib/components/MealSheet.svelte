<!--
	Details of a planned meal: move to another day, mark made / not made, dates for its products,
	give a free-text meal a recipe, remove.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { nl } from '#lib/i18n/nl.ts';
	import type { MealView } from '#lib/types.ts';
	import { dayLong, dayMonth, dayShort, type IsoDate } from '#lib/week.ts';
	import DayWheel from './DayWheel.svelte';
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
		/** set (or with '' clear) an ingredient's date */
		ondate: (itemId: number, date: string, kind: 'use_by' | 'best_before') => void;
		/** date another product for this meal ("mozzarella tot do") */
		onadddate: () => void;
		/** free-text meal: pick one of the recipes */
		onchooserecipe: () => void;
	}

	let {
		open,
		meal,
		days,
		today,
		onclose,
		onmove,
		onmark,
		onremove,
		ondate,
		onadddate,
		onchooserecipe
	}: Props = $props();
	/** ingredient whose date wheel is open */
	let editing = $state<number | null>(null);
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

			{#if !meal.recipeId}
				<section>
					<p class="hint">{nl.week.mealSheet.noRecipe}</p>
					<div class="pair">
						<button type="button" class="secondary" onclick={onchooserecipe}>
							{nl.week.mealSheet.chooseRecipe}
						</button>
						<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved route + query string (resolve() can't type a query on a dynamic route) -->
						<a
							class="secondary"
							href={`${resolve('/recipes/[id]', { id: 'new' })}?meal=${meal.id}`}
						>
							{nl.week.mealSheet.makeRecipe}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</div>
				</section>
			{/if}

			{#if meal.status === 'planned'}
				<section>
					<h2>{nl.week.mealSheet.dates}</h2>
					<p class="hint">{nl.week.mealSheet.datesHint}</p>
					{#if meal.ingredients.length}
						<ul class="dates">
							{#each meal.ingredients as ing (ing.itemId)}
								{@const kind = ing.kind ?? 'use_by'}
								<li>
									<span class="name">{ing.name}</span>
									<button
										type="button"
										class="date"
										aria-expanded={editing === ing.itemId}
										aria-label={nl.week.mealSheet.dateLabel(ing.name)}
										onclick={() => (editing = editing === ing.itemId ? null : ing.itemId)}
									>
										{ing.date
											? `${dayShort(ing.date)} ${dayMonth(ing.date)}`
											: nl.week.mealSheet.setDate}
									</button>
									<select
										value={kind}
										aria-label={nl.week.mealSheet.kindLabel(ing.name)}
										disabled={!ing.date}
										onchange={(e) =>
											ing.date &&
											ondate(
												ing.itemId,
												ing.date,
												e.currentTarget.value as 'use_by' | 'best_before'
											)}
									>
										<option value="use_by">{nl.shop.useBy}</option>
										<option value="best_before">{nl.shop.bestBefore}</option>
									</select>
									{#if editing === ing.itemId}
										<div class="wheel">
											<DayWheel
												from={today}
												value={ing.date}
												label={nl.week.mealSheet.dateLabel(ing.name)}
												onchange={(date: IsoDate) => ondate(ing.itemId, date, kind)}
											/>
											{#if ing.date}
												<button
													type="button"
													class="clear"
													onclick={() => {
														ondate(ing.itemId, '', kind);
														editing = null;
													}}
												>
													{nl.week.mealSheet.noDate}
												</button>
											{/if}
										</div>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
					<button type="button" class="add-date" onclick={onadddate}>
						{nl.week.mealSheet.addDate}
					</button>
				</section>
			{/if}

			{#if meal.recipeId}
				<div class="recipe-links">
					<a class="secondary" href={resolve('/recipes/[id]', { id: String(meal.recipeId) })}>
						{nl.week.mealSheet.recipe}
					</a>
					<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved route + query string -->
					<a
						class="secondary cook"
						href={`${resolve('/recipes/[id]', { id: String(meal.recipeId) })}?koken`}
					>
						{nl.week.mealSheet.cook}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</div>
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
		background: var(--c-inverse);
		color: var(--c-on-inverse);
	}

	.hint {
		margin: -4px 0 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.dates {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.dates li {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 6px 8px;
		align-items: center;
	}

	.dates .name {
		grid-column: 1 / -1;
		font-size: 14px;
		font-weight: 500;
	}

	.dates .date,
	.dates select {
		height: var(--touch);
		padding: 0 10px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
		font-size: 15px;
	}

	.dates .date {
		text-align: left;
		font-weight: 500;
		cursor: pointer;
	}

	.dates .wheel {
		grid-column: 1 / -1;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
	}

	.clear {
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-warn);
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.pair .secondary {
		padding: 0 8px;
		font-size: 14px;
		text-align: center;
		cursor: pointer;
	}

	.add-date {
		align-self: flex-start;
		min-height: var(--touch);
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--c-primary);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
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

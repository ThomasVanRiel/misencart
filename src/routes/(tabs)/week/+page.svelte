<script lang="ts">
	import { onMount } from 'svelte';
	import { StickyNote } from '@lucide/svelte';
	import { pushState, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { href } from '#lib/href.ts';
	import { libraryDrag } from '#lib/client/drag.svelte.ts';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { useApp } from '#lib/client/view.ts';
	import { wide } from '#lib/client/wide.svelte.ts';
	import AddMealSheet from '#lib/components/AddMealSheet.svelte';
	import RecipeIcon from '#lib/components/RecipeIcon.svelte';
	import { iconFor, recipeIcon, type RecipeIcon as RecipeIconKey } from '#lib/recipe-icons.ts';
	import DayBadge from '#lib/components/DayBadge.svelte';
	import DayNoteSheet from '#lib/components/DayNoteSheet.svelte';
	import FamilyNote from '#lib/components/FamilyNote.svelte';
	import AccountButton from '#lib/components/AccountButton.svelte';
	import Library from '#lib/components/Library.svelte';
	import ListPanel from '#lib/components/ListPanel.svelte';
	import MealSheet from '#lib/components/MealSheet.svelte';
	import PerishableSheet from '#lib/components/PerishableSheet.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { newMutationId, type Mutation } from '#lib/mutations.ts';
	import type { MealView } from '#lib/types.ts';
	import {
		addDays,
		dayLong,
		dayMonth,
		dayOrDate,
		dayShort,
		daysBetween,
		isoWeek,
		planDay,
		weekRange,
		type IsoDate
	} from '#lib/week.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const app = useApp();
	const pending = $derived(app.view().pendingCheck);
	const recipeIcons = $derived(new Map(app.view().recipes.map((r) => [r.id, recipeIcon(r)])));
	/** the recipe's icon (the family may have picked one), else one from the meal's own title */
	const mealIcon = (meal: MealView): RecipeIconKey =>
		(meal.recipeId ? recipeIcons.get(meal.recipeId) : undefined) ?? iconFor(meal.title);

	/** Optimistic changes until the refreshed week arrives. */
	let overrides = $state<
		Record<number, Partial<Pick<MealView, 'date' | 'status'>> & { removed?: true }>
	>({});
	/** the same for notes, by day */
	let noteOverrides = $state<Record<IsoDate, string | null>>({});
	$effect(() => {
		void data.week;
		overrides = {};
		noteOverrides = {};
	});

	const apply = (m: MealView): MealView | null =>
		overrides[m.id]?.removed ? null : { ...m, ...overrides[m.id] };
	const allMeals = $derived(
		[...data.week.carryOver, ...data.week.days.flatMap((d) => d.meals)]
			.map(apply)
			.filter((m): m is MealView => m !== null)
	);
	const dayDates = $derived(data.week.days.map((d) => d.date));
	const days = $derived(
		data.week.days.map(({ date, note }) => ({
			date,
			note: date in noteOverrides ? noteOverrides[date] : note,
			meals: allMeals.filter((m) => m.date === date)
		}))
	);
	const carryOver = $derived(
		allMeals.filter((m) => m.date !== null && m.date < data.week.monday && m.status === 'planned')
	);
	const mealInSheet = $derived(
		page.state.sheet === 'meal' ? allMeals.find((m) => m.id === page.state.mealId) : undefined
	);
	/** the free-text meal whose recipe is being chosen */
	const linkingMeal = $derived(
		page.state.sheet === 'addMeal' && page.state.linkMeal
			? allMeals.find((m) => m.id === page.state.linkMeal)
			: undefined
	);
	/** the meal a product is being dated for */
	const perishableFor = $derived(
		page.state.sheet === 'perishable' && page.state.forMeal
			? allMeals.find((m) => m.id === page.state.forMeal)
			: undefined
	);

	async function send(m: Mutation) {
		const [result] = await sync.send(m);
		if (!result?.ok) toasts.show(t.common.failed);
		return result;
	}

	function move(meal: MealView, date: IsoDate) {
		if (meal.date === date) return;
		overrides[meal.id] = { ...overrides[meal.id], date };
		void send({ id: newMutationId(), type: 'move_meal', mealId: meal.id, date });
		toasts.show(t.week.moved(meal.title, dayLong(date)));
	}

	const noteOn = (date: IsoDate | undefined) => days.find((d) => d.date === date)?.note ?? null;

	function setNote(date: IsoDate, note: string | null) {
		history.back();
		noteOverrides[date] = note;
		void send({ id: newMutationId(), type: 'set_day_note', date, note });
	}

	const weeklyList = $derived(app.view().lists.find((l) => l.kind === 'weekly'));
	/** products on the weekly list now, for the meal sheet's "+ List" */
	const onWeeklyList = $derived(
		new Set(
			app
				.view()
				.entries.filter((e) => e.listId === weeklyList?.id && e.status !== 'bought')
				.map((e) => e.itemId)
		)
	);

	/** a product the check left off (or one forgotten there), with the recipe's amount */
	function addToList(ingredient: MealView['ingredients'][number]) {
		if (!weeklyList) return;
		const add: Mutation = {
			id: newMutationId(),
			type: 'add',
			listId: weeklyList.id,
			item: { id: ingredient.itemId },
			qty: ingredient.qty
		};
		void send(add);
		toasts.show(t.add.added(ingredient.name), {
			label: t.common.undo,
			undo: true,
			run: () => void send({ id: newMutationId(), type: 'undo_add', target: add.id })
		});
	}

	function mark(meal: MealView, status: MealView['status']) {
		overrides[meal.id] = { ...overrides[meal.id], status };
		void send({ id: newMutationId(), type: 'mark_meal', mealId: meal.id, status });
	}

	async function linkRecipe(mealId: number, recipeId: number) {
		history.back();
		const result = await send({ id: newMutationId(), type: 'link_meal_recipe', mealId, recipeId });
		const recipe = app.view().recipes.find((r) => r.id === recipeId);
		if (result?.ok && recipe) toasts.show(t.week.mealSheet.linked(recipe.name));
	}

	function remove(meal: MealView) {
		overrides[meal.id] = { removed: true };
		history.back();
		void send({ id: newMutationId(), type: 'remove_meal', mealId: meal.id });
		toasts.show(t.week.mealSheet.removed(meal.title));
	}

	async function addMeal(date: IsoDate, meal: { recipeId: number } | { title: string }) {
		if (page.state.sheet === 'addMeal') history.back();
		const title =
			'title' in meal
				? meal.title
				: (app.view().recipes.find((r) => r.id === meal.recipeId)?.name ?? '');
		const result = await send({ id: newMutationId(), type: 'plan_meal', ...meal, date });
		if (!result?.ok) return;
		const recipe =
			'recipeId' in meal ? app.view().recipes.find((r) => r.id === meal.recipeId) : undefined;
		if (recipe && recipe.ingredientCount > 0) {
			// ingredients reach the list after checking: offer that right away
			toasts.show(t.week.planned(title, dayLong(date)), {
				label: t.week.checkNow,
				run: () => void app.openCheck()
			});
		} else if (!recipe) {
			toasts.show(t.week.plannedFree(title, dayLong(date)));
		} else {
			toasts.show(t.week.planned(title, dayLong(date)));
		}
	}

	/** First shown day from today on without a meal, else today. */
	function firstFreeDay(after?: string | null): IsoDate {
		const from = after && after > data.week.today ? after : data.week.today;
		return (
			days.find((d) => d.date >= from && d.meals.length === 0)?.date ??
			days.find((d) => d.date >= data.week.today && d.meals.length === 0)?.date ??
			data.week.today
		);
	}

	type Suggestion = (typeof data.week.suggestions)[number];

	/** a suggestion goes on its usual weekday when that's free, else the first free day */
	function suggestionDay(recipeId: number): IsoDate {
		const usual = data.week.suggestions.find((s) => s.recipeId === recipeId)?.usualDay ?? null;
		const free = days.map((d) => ({ date: d.date, free: d.meals.length === 0 }));
		return planDay(usual, free, data.week.today, firstFreeDay());
	}

	function suggestionWhy(s: Suggestion): string {
		if (s.reason.kind === 'season') return t.week.suggestSeason;
		const weeks = t.week.weeksAgo(s.weeks);
		return s.reason.kind === 'rhythm' ? t.week.suggestRhythm(weeks, s.reason.every) : weeks;
	}

	// "Niet nu" on a leftover hint: per device, like a folded section
	const DISMISSED_KEY = 'misencart:leftover-dismissed';
	let dismissed = $state<string[]>([]);
	onMount(() => {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]');
			if (Array.isArray(saved)) dismissed = saved.filter((k) => typeof k === 'string');
		} catch {
			// storage unavailable: hints just come back
		}
	});
	const leftover = $derived.by(() => {
		const l = data.week.leftover;
		if (!l || dismissed.includes(`${l.meal.id}:${l.recipe.id}`)) return null;
		// gone once the recipe is planned or the meal is no longer planned
		if (allMeals.some((m) => m.recipeId === l.recipe.id && m.status === 'planned')) return null;
		if (!allMeals.some((m) => m.id === l.meal.id && m.status === 'planned')) return null;
		return l;
	});

	function dismissLeftover(key: string) {
		dismissed = [...dismissed, key].slice(-20);
		try {
			localStorage.setItem(DISMISSED_KEY, JSON.stringify(dismissed));
		} catch {
			// not remembered on this device
		}
	}

	// Drag a meal by its handle to another day.
	let drag = $state<{ mealId: number; startY: number; dy: number; over: IsoDate | null } | null>(
		null
	);

	function dragStart(event: PointerEvent, meal: MealView) {
		event.preventDefault();
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		drag = { mealId: meal.id, startY: event.clientY, dy: 0, over: meal.date };
	}

	function dragMove(event: PointerEvent) {
		if (!drag) return;
		drag.dy = event.clientY - drag.startY;
		const target = document
			.elementsFromPoint(event.clientX, event.clientY)
			.find((el) => el instanceof HTMLElement && el.dataset.day) as HTMLElement | undefined;
		drag.over = target?.dataset.day ?? drag.over;
	}

	function dragEnd() {
		if (!drag) return;
		const meal = allMeals.find((m) => m.id === drag!.mealId);
		const over = drag.over;
		drag = null;
		if (meal && over) move(meal, over);
	}

	function meta(meal: MealView): string {
		return [
			meal.addedById !== data.memberId ? meal.addedBy : null,
			meal.toCheck
				? t.week.toCheck
				: meal.ingredientCount
					? t.week.ingredients(meal.ingredientCount)
					: null
		]
			.filter(Boolean)
			.join(' · ');
	}

	function sub(meal: MealView): { text: string; warn: boolean } {
		if (meal.status === 'made') return { text: t.week.made, warn: false };
		if (meal.status === 'skipped') return { text: t.week.skipped, warn: false };
		const e = meal.expiry;
		if (!e) return { text: '', warn: false };
		const day = dayOrDate(e.date, data.week.today);
		if (e.late && meal.date)
			return {
				text: t.week.expiryLate(e.itemName, day, daysBetween(e.date, meal.date)),
				warn: true
			};
		return {
			text:
				e.kind === 'use_by'
					? t.week.expiryUseBy(e.itemName.toLowerCase(), day)
					: t.week.expiryBestBefore(e.itemName, day),
			warn: false
		};
	}

	function setDate(meal: MealView, itemId: number, date: string, kind: 'use_by' | 'best_before') {
		void send({
			id: newMutationId(),
			type: 'set_expiry',
			itemId,
			date: date || null,
			kind,
			mealId: meal.id
		});
	}

	const suggestion = $derived(data.week.moveSuggestion);
	const suggestedMeal = $derived(
		suggestion
			? allMeals.find((m) => m.id === suggestion.mealId && m.date !== suggestion.date)
			: undefined
	);
</script>

{#snippet mealRow(
	meal: MealView,
	dayLabel: string,
	isToday: boolean,
	past: boolean,
	addDate?: IsoDate
)}
	<div
		class="row"
		class:dragging={drag?.mealId === meal.id}
		class:done={meal.status !== 'planned'}
		style:transform={drag?.mealId === meal.id ? `translateY(${drag.dy}px)` : undefined}
	>
		{#if addDate}
			<DayBadge
				label={dayLabel}
				today={isToday}
				addLabel={t.week.addMealTo(dayLong(addDate))}
				onadd={() => void pushState('', { sheet: 'addMeal', date: addDate })}
			/>
		{:else if dayLabel}
			<DayBadge label={dayLabel} />
		{:else}
			<span class="badge-gap" aria-hidden="true"></span>
		{/if}
		<button
			type="button"
			class="meal"
			aria-label={t.week.open(meal.title)}
			onclick={() => void pushState('', { sheet: 'meal', mealId: meal.id })}
		>
			<span class="title"><RecipeIcon icon={mealIcon(meal)} size={18} />{meal.title}</span>
			{#if isToday || sub(meal).text}
				{@const info = sub(meal)}
				<span class="sub" class:warn={info.warn}>
					{#if isToday}<b>{t.week.today}</b>{/if}{isToday && info.text
						? ` · ${info.text}`
						: info.text}
				</span>
			{/if}
		</button>
		{#if meta(meal)}<span class="meta">{meta(meal)}</span>{/if}
		{#if past && meal.status === 'planned'}
			<span class="marks">
				<button
					type="button"
					class="mark made"
					aria-label={t.week.markMade(meal.title)}
					onclick={() => mark(meal, 'made')}
				>
					<svg
						width="16"
						height="16"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.6"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M5 12l5 5L20 7" />
					</svg>
				</button>
				<button
					type="button"
					class="mark skip"
					aria-label={t.week.markSkipped(meal.title)}
					onclick={() => mark(meal, 'skipped')}
				>
					<svg
						width="14"
						height="14"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.6"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</span>
		{/if}
		{#if meal.status === 'planned' && (meal.date! >= data.week.today || meal.date! < data.week.monday)}
			<button
				type="button"
				class="handle"
				aria-label={t.week.drag(meal.title)}
				onpointerdown={(e) => dragStart(e, meal)}
				onpointermove={dragMove}
				onpointerup={dragEnd}
				onpointercancel={() => (drag = null)}
			>
				<svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
					<circle cx="4" cy="3" r="1.6" /><circle cx="10" cy="3" r="1.6" /><circle
						cx="4"
						cy="9"
						r="1.6"
					/><circle cx="10" cy="9" r="1.6" /><circle cx="4" cy="15" r="1.6" /><circle
						cx="10"
						cy="15"
						r="1.6"
					/>
				</svg>
			</button>
		{/if}
	</div>
{/snippet}

{#snippet week()}
	<header>
		<div>
			<p class="kicker">{t.week.heading(data.week.week, weekRange(data.week.monday))}</p>
			<h1>{t.week.title}</h1>
		</div>
		<AccountButton name={page.data.me ?? null} />
	</header>

	{#if carryOver.length}
		<section class="carry">
			<h2>{t.week.carryOver}</h2>
			<p class="hint">{t.week.carryOverHint}</p>
			<div class="box">
				{#each carryOver as meal (meal.id)}
					{@render mealRow(meal, dayShort(meal.date!), false, true)}
				{/each}
			</div>
		</section>
	{/if}

	<ul class="box days" aria-label={t.week.days}>
		{#each days as day (day.date)}
			{@const isToday = day.date === data.week.today}
			{@const past = day.date <= data.week.today}
			{@const weeksAhead = daysBetween(data.week.monday, day.date) / 7}
			<li
				data-day={day.date}
				class:over={(drag && drag.over === day.date) || libraryDrag.isOver({ day: day.date })}
				ondragover={(e) =>
					libraryDrag.accept(e, { day: day.date }, (item) => item.kind === 'recipe')}
				ondrop={(e) => {
					const item = libraryDrag.take(e);
					if (item) void addMeal(day.date, { recipeId: item.id });
				}}
			>
				{#if weeksAhead === 1}
					<p class="next-week-label">{t.week.nextWeek}</p>
				{:else if weeksAhead > 1 && Number.isInteger(weeksAhead)}
					<p class="next-week-label">{t.week.laterWeek(isoWeek(day.date))}</p>
				{/if}
				{#each day.meals as meal, i (meal.id)}
					{@render mealRow(
						meal,
						i === 0 ? dayShort(day.date) : '',
						isToday,
						past,
						i === 0 ? day.date : undefined
					)}
				{/each}
				{#if day.meals.length === 0}
					<div class="row">
						<button
							type="button"
							class="add"
							aria-label={t.week.addMealTo(dayLong(day.date))}
							onclick={() => void pushState('', { sheet: 'addMeal', date: day.date })}
						>
							<DayBadge label={dayShort(day.date)} today={isToday} empty />
							{t.week.addMeal}
						</button>
					</div>
				{/if}
				{#if day.note}
					<button
						type="button"
						class="day-note"
						aria-label={t.week.dayNote.open(dayLong(day.date), day.note)}
						onclick={() => void pushState('', { sheet: 'dayNote', date: day.date })}
					>
						<StickyNote size={15} aria-hidden="true" />
						<span>{day.note}</span>
					</button>
				{/if}
				{#if libraryDrag.item && libraryDrag.isOver({ day: day.date })}
					<!-- an overlay, not a replacement: the element under the pointer must stay -->
					<span class="drop-here" aria-hidden="true">
						{t.desk.dropHere(libraryDrag.item.name)}
					</span>
				{/if}
			</li>
		{/each}
	</ul>
	{#if suggestion && suggestedMeal}
		<div class="suggest-move" role="status">
			<span>
				<b>{t.week.moveTitle(suggestion.title, dayLong(suggestion.date))}</b>
				<span>
					{t.week.moveText(
						suggestion.itemName,
						dayLong(suggestion.date).replace(/^./, (c) => c.toUpperCase())
					)}
				</span>
			</span>
			<button type="button" onclick={() => move(suggestedMeal, suggestion.date)}>
				{t.week.moveButton}
			</button>
		</div>
	{:else if leftover}
		{@const l = leftover}
		<div class="suggest-move leftover" role="status">
			<span>
				<b>{t.week.leftoverTitle(l.items, l.meal.title)}</b>
				<span>{t.week.leftoverText(l.recipe.name)}</span>
			</span>
			<div class="leftover-buttons">
				<button
					type="button"
					class="quiet"
					onclick={() => dismissLeftover(`${l.meal.id}:${l.recipe.id}`)}
				>
					{t.week.leftoverDismiss}
				</button>
				<button
					type="button"
					onclick={() => void addMeal(firstFreeDay(l.meal.date), { recipeId: l.recipe.id })}
				>
					{t.week.leftoverButton}
				</button>
			</div>
		</div>
	{/if}
	<p class="hint">{t.week.hint}</p>

	<section>
		<h2>{t.week.perishables}</h2>
		<p class="hint sec">{t.week.perishablesHint}</p>
		{#if data.week.perishables.length}
			<ul class="box perishables">
				{#each data.week.perishables as p (p.itemId)}
					{@const urgent = p.kind === 'use_by' && p.date <= addDays(data.week.today, 1)}
					<li>
						<button
							type="button"
							aria-label={t.week.editPerishable(p.name)}
							onclick={() => void pushState('', { sheet: 'perishable', itemId: p.itemId })}
						>
							<span class="title">{p.name}</span>
							<span class="when" class:warn={urgent}>
								{p.date < data.week.today
									? t.week.expired
									: p.kind === 'use_by'
										? t.week.useByShort(`${dayShort(p.date)} ${dayMonth(p.date)}`)
										: t.week.bestBeforeShort(`${dayShort(p.date)} ${dayMonth(p.date)}`)}
							</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		<button
			type="button"
			class="add-perishable"
			onclick={() => void pushState('', { sheet: 'perishable' })}
		>
			{t.week.addPerishable}
		</button>
	</section>

	<section>
		<h2>{t.week.familyNote.title}</h2>
		<p class="hint sec">{t.week.familyNote.hint}</p>
		<FamilyNote
			note={data.week.familyNote}
			onsave={(note: string | null) =>
				void send({ id: newMutationId(), type: 'set_family_note', note })}
		/>
	</section>

	{#if data.week.suggestions.length && !wide.current}
		<section>
			<h2>{t.week.suggestions}</h2>
			<div class="chips">
				{#each data.week.suggestions as s (s.recipeId)}
					<button
						type="button"
						class="chip"
						aria-label={t.week.suggestLabel(s.name, suggestionWhy(s))}
						onclick={() => void addMeal(suggestionDay(s.recipeId), { recipeId: s.recipeId })}
					>
						{s.name} <span>{suggestionWhy(s)}</span>
					</button>
				{/each}
			</div>
		</section>
	{/if}

	{#if pending}
		<div class="cta">
			<a class="primary" href={href('/check')} onclick={app.checkLink}>
				{pending.meals.length === 1
					? t.week.checkOne(pending.meals[0].title, pending.items)
					: t.week.checkMany(pending.items)}
			</a>
		</div>
	{/if}
{/snippet}

{#if wide.current}
	<div class="desk">
		<section class="col side" aria-label={t.desk.library}>
			<Library
				suggestions={data.week.suggestions}
				onplan={(recipeId: number) => void addMeal(suggestionDay(recipeId), { recipeId })}
			/>
		</section>
		<div class="col main">
			{@render week()}
		</div>
		<section class="col side" aria-label={t.list.title}>
			<ListPanel desk />
		</section>
	</div>
{:else}
	{@render week()}
{/if}

<MealSheet
	open={page.state.sheet === 'meal' && !!mealInSheet}
	meal={mealInSheet}
	days={dayDates}
	today={data.week.today}
	onclose={() => history.back()}
	onmove={(date: IsoDate) => {
		if (mealInSheet) move(mealInSheet, date);
		history.back();
	}}
	onmark={(status: MealView['status']) => mealInSheet && mark(mealInSheet, status)}
	onremove={() => mealInSheet && remove(mealInSheet)}
	ondate={(itemId: number, date: string, kind: 'use_by' | 'best_before') =>
		mealInSheet && setDate(mealInSheet, itemId, date, kind)}
	onadddate={() =>
		mealInSheet && void pushState('', { sheet: 'perishable', forMeal: mealInSheet.id })}
	onchooserecipe={() =>
		mealInSheet && void pushState('', { sheet: 'addMeal', linkMeal: mealInSheet.id })}
	onList={onWeeklyList}
	onaddtolist={addToList}
/>
<PerishableSheet
	open={page.state.sheet === 'perishable'}
	current={page.state.itemId
		? data.week.perishables.find((p) => p.itemId === page.state.itemId)
		: undefined}
	catalog={app.view().catalog}
	today={data.week.today}
	sub={perishableFor ? t.week.addSheet.linkSub(perishableFor.title) : undefined}
	onclose={() => history.back()}
	onsave={(
		item: { itemId: number } | { name: string },
		date: IsoDate,
		kind: 'use_by' | 'best_before'
	) => {
		const mealId = perishableFor?.id;
		history.back();
		void send({ id: newMutationId(), type: 'set_expiry', ...item, date, kind, mealId });
	}}
	onclear={(itemId: number) => {
		history.back();
		void send({ id: newMutationId(), type: 'set_expiry', itemId, date: null, kind: 'use_by' });
	}}
/>
<AddMealSheet
	open={page.state.sheet === 'addMeal'}
	date={page.state.date}
	recipes={app.view().recipes}
	linkFor={linkingMeal?.title}
	onclose={() => history.back()}
	onadd={(meal: { recipeId: number } | { title: string }) => {
		if (linkingMeal) {
			if ('recipeId' in meal) void linkRecipe(linkingMeal.id, meal.recipeId);
		} else if (page.state.date) void addMeal(page.state.date, meal);
	}}
	onnote={noteOn(page.state.date)
		? undefined
		: (noteDraft: string) =>
				void replaceState('', { sheet: 'dayNote', date: page.state.date, noteDraft })}
/>
<DayNoteSheet
	open={page.state.sheet === 'dayNote'}
	date={page.state.date}
	note={noteOn(page.state.date)}
	draft={page.state.noteDraft}
	onclose={() => history.back()}
	onsave={(note: string | null) => page.state.date && setNote(page.state.date, note)}
/>

<style>
	.desk {
		display: grid;
		grid-template-columns: minmax(260px, 1fr) minmax(440px, 1.6fr) minmax(300px, 1.1fr);
		align-items: start;
		gap: 20px;
	}

	.col {
		display: flex;
		flex-direction: column;
		gap: 14px;
		min-width: 0;
		padding: 18px;
		border: 1px solid var(--c-border);
		border-radius: 16px;
		background: var(--c-surface);
	}

	.col.main {
		background: none;
		border: 0;
		padding: 0;
	}

	/* the library and the list stay in view while the week scrolls */
	.col.side {
		position: sticky;
		top: 88px;
		max-height: calc(100dvh - 112px);
		overflow-y: auto;
	}

	/* a scrolling flex column would squash its children */
	.col.side > :global(*) {
		flex-shrink: 0;
	}

	.drop-here {
		position: absolute;
		inset: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		padding-left: 54px;
		background: var(--c-primary-tint);
		pointer-events: none;
		font-size: 15px;
		font-weight: 600;
		color: var(--c-primary-dark);
	}

	.days li.over {
		outline: 2px dashed var(--c-primary);
		outline-offset: -4px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
	}

	.kicker {
		margin: 0;
		font-size: 13px;
		color: var(--c-muted);
	}

	h1 {
		margin-top: 2px;
		font-size: 32px;
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.box {
		margin: 0;
		padding: 0;
		list-style: none;
		background: var(--c-surface);
		border-radius: var(--radius-lg);
		border: 1px solid var(--c-border);
		overflow: hidden;
	}

	.days li {
		position: relative;
		border-bottom: 1px solid var(--c-border);
		transition: background 100ms;
	}

	.days li:last-child {
		border-bottom: 0;
	}

	.days li.over {
		background: var(--c-primary-tint);
	}

	.next-week-label {
		margin: 0;
		padding: 10px 12px 2px;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--c-muted);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 56px;
		padding: 4px 4px 4px 6px;
		background: inherit;
	}

	.carry .row + .row {
		border-top: 1px solid var(--c-border);
	}

	.row.dragging {
		position: relative;
		z-index: 5;
		background: var(--c-surface);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.15);
		border-radius: var(--radius);
	}

	/* keeps second meals of a day aligned under the first one's badge */
	.badge-gap {
		flex: none;
		width: var(--touch);
	}

	.meal {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-height: var(--touch);
		justify-content: center;
		padding: 0;
		border: 0;
		background: none;
		text-align: left;
		cursor: pointer;
	}

	.title {
		font-size: 15px;
		font-weight: 500;
	}

	.done .title {
		color: var(--c-muted);
	}

	/* the meal's icon sits in the title's first line, so long names still wrap under it */
	.title :global(.ri) {
		vertical-align: -3px;
		margin-right: 6px;
	}

	.done .title :global(.ri) {
		opacity: 0.6;
	}

	.sub {
		font-size: 12px;
		color: var(--c-muted);
	}

	.sub.warn {
		color: var(--c-warn);
	}

	.suggest-move {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-warn-tint);
		border: 1px solid var(--c-warn-border);
	}

	.suggest-move > span {
		flex: 1;
		min-width: 180px;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 12px;
		color: var(--c-warn-ink);
	}

	.suggest-move b {
		font-size: 14px;
		color: var(--c-ink);
	}

	.suggest-move button {
		height: var(--touch);
		padding: 0 14px;
		border: 0;
		border-radius: 10px;
		background: var(--c-warn-fill);
		color: var(--c-on-fill);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.leftover {
		background: var(--c-primary-tint);
		border-color: var(--c-primary-border);
	}

	.leftover > span {
		color: var(--c-muted-strong);
	}

	.leftover button {
		background: var(--c-primary-fill);
	}

	.leftover-buttons {
		display: flex;
		gap: 4px;
		margin-left: auto;
	}

	.leftover button.quiet {
		background: none;
		color: var(--c-primary-dark);
	}

	.sub b {
		color: var(--c-primary-dark);
		font-weight: 600;
	}

	.meta {
		flex: none;
		font-size: 12px;
		color: var(--c-muted);
	}

	.marks {
		display: flex;
		gap: 6px;
		padding-right: 4px;
	}

	.mark {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		border-radius: 18px;
		background: var(--c-surface);
		cursor: pointer;
	}

	.mark::after {
		content: '';
		position: absolute;
		inset: -4px;
	}

	.mark.made {
		border: 1px solid var(--c-primary);
		color: var(--c-primary-dark);
	}

	.mark.skip {
		border: 1px solid var(--c-border-strong);
		color: var(--c-muted);
	}

	.handle {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--touch);
		height: var(--touch);
		border: 0;
		background: none;
		color: var(--c-control);
		touch-action: none;
		cursor: grab;
	}

	.add {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		text-align: left;
		font-size: 15px;
		color: var(--c-muted);
		cursor: pointer;
	}

	/* under the day's meals, its text in line with their titles (6 px + badge + 10 px) */
	.day-note {
		display: flex;
		align-items: center;
		gap: 6px;
		width: 100%;
		min-height: var(--touch);
		margin-top: -6px;
		padding: 4px 12px 6px calc(var(--touch) + 16px);
		border: 0;
		background: none;
		text-align: left;
		font-size: 13px;
		color: var(--c-muted-strong);
		cursor: pointer;
	}

	.day-note :global(svg) {
		flex: none;
		color: var(--c-primary-dark);
	}

	.day-note span {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.hint {
		margin: -6px 0 0;
		font-size: 12px;
		color: var(--c-muted);
	}

	.carry .hint {
		margin: -4px 0 0;
	}

	.hint.sec {
		margin: -4px 0 0;
	}

	.perishables li {
		border-bottom: 1px solid var(--c-border);
	}

	.perishables li:last-child {
		border-bottom: 0;
	}

	.perishables button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		width: 100%;
		min-height: 48px;
		padding: 4px 14px;
		border: 0;
		background: none;
		text-align: left;
		cursor: pointer;
	}

	.when {
		font-size: 13px;
		color: var(--c-muted);
	}

	.when.warn {
		color: var(--c-warn);
		font-weight: 600;
	}

	.add-perishable {
		align-self: flex-start;
		min-height: var(--touch);
		padding: 0 14px;
		border: 1px dashed var(--c-control);
		border-radius: var(--radius);
		background: none;
		color: var(--c-primary-dark);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 44px;
		padding: 0 12px;
		border-radius: 22px;
		border: 1px solid var(--c-border-strong);
		background: var(--c-surface);
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.chip span {
		color: var(--c-muted);
		font-weight: 400;
	}

	.cta {
		position: sticky;
		bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 12px);
		margin-top: auto;
		padding-top: 12px;
	}

	.primary {
		display: flex;
		justify-content: center;
		align-items: center;
		height: 52px;
		border-radius: var(--radius-lg);
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
		font-size: 16px;
		font-weight: 600;
		text-decoration: none;
		box-shadow: 0 4px 14px rgb(0 0 0 / 0.08);
	}

	.primary:hover {
		color: var(--c-on-fill);
	}
</style>

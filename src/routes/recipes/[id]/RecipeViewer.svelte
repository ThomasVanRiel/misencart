<!--
	A recipe to read and cook from: amounts for the servings on screen (not saved), sub-recipes
	expanded in place, the method as numbered steps with timers, and a cooking mode that keeps
	the screen on. What is ticked off lives in this tab only (sessionStorage), never in the log.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto, pushState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteSet } from 'svelte/reactivity';
	import { sync } from '#lib/client/sync.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import IconPicker from '#lib/components/IconPicker.svelte';
	import PlanDaySheet from '#lib/components/PlanDaySheet.svelte';
	import {
		FACTORS,
		formatClock,
		lineQty,
		servingsFactor,
		stepParts,
		stepSections,
		type CookLine,
		type CookRecipe
	} from '#lib/cooking.ts';
	import { qtyToText } from '#lib/format.ts';
	import { nl } from '#lib/i18n/nl.ts';
	import { newMutationId } from '#lib/mutations.ts';
	import { formatNumber } from '#lib/quantity.ts';
	import { dayLong, type IsoDate } from '#lib/week.ts';
	import type { PageData } from './$types';

	interface Timer {
		id: number;
		label: string;
		seconds: number;
		endsAt: number;
		/** the alarm went off */
		rang: boolean;
	}

	interface Saved {
		servings: number | null;
		factor: number;
		got: string[];
		done: string[];
		collapsed: string[];
		timers: Timer[];
	}

	let { data, onedit }: { data: PageData; onedit: () => void } = $props();

	// The page only shows the viewer when the recipe exists.
	const recipe = $derived(data.cook as CookRecipe);
	const id = untrack(() => data.cook!.id);
	const storageKey = `misencart:cook:${id}`;

	let servings = $state<number | null>(untrack(() => data.cook!.servings));
	/** without a serving count: ×½, ×1, ×2… */
	let factorPick = $state(1);
	const got = new SvelteSet<string>();
	const done = new SvelteSet<string>();
	const collapsed = new SvelteSet<string>();
	let timers = $state<Timer[]>([]);
	let now = $state(Date.now());
	let cooking = $state(untrack(() => page.url.searchParams.has('koken')));
	let awake = $state(false);
	let announce = $state('');
	let restored = false;

	const factor = $derived(recipe.servings ? servingsFactor(recipe.servings, servings) : factorPick);
	const sections = $derived(stepSections(recipe));
	const stepKeys = $derived(sections.flatMap((s) => s.steps.map((_, i) => `${s.recipeId}.${i}`)));
	const current = $derived(stepKeys.find((k) => !done.has(k)) ?? null);
	const progress = $derived(got.size + done.size + timers.length > 0);
	const changedServings = $derived(
		recipe.servings ? servings !== recipe.servings : factorPick !== 1
	);

	// ---------------------------------------------------------- keep progress in this tab

	onMount(() => {
		try {
			const raw = sessionStorage.getItem(storageKey);
			if (raw) {
				const saved = JSON.parse(raw) as Saved;
				servings = saved.servings ?? servings;
				factorPick = saved.factor || 1;
				for (const k of saved.got) got.add(k);
				for (const k of saved.done) done.add(k);
				for (const k of saved.collapsed) collapsed.add(k);
				timers = saved.timers ?? [];
			}
		} catch {
			// storage unavailable or old format: start fresh
		}
		restored = true;
	});

	$effect(() => {
		const saved: Saved = {
			servings,
			factor: factorPick,
			got: [...got],
			done: [...done],
			collapsed: [...collapsed],
			timers: $state.snapshot(timers)
		};
		if (!restored) return;
		try {
			sessionStorage.setItem(storageKey, JSON.stringify(saved));
		} catch {
			// private mode or full: progress just isn't kept
		}
	});

	function restart() {
		got.clear();
		done.clear();
		timers = [];
		servings = recipe.servings;
		factorPick = 1;
	}

	// ------------------------------------------------------------------- servings

	function fewer() {
		if (recipe.servings) servings = Math.max(1, (servings ?? 1) - 1);
		else factorPick = FACTORS[Math.max(0, FACTORS.indexOf(factorPick) - 1)];
	}

	function more() {
		if (recipe.servings) servings = Math.min(100, (servings ?? 0) + 1);
		else factorPick = FACTORS[Math.min(FACTORS.length - 1, FACTORS.indexOf(factorPick) + 1)];
	}

	function resetServings() {
		servings = recipe.servings;
		factorPick = 1;
	}

	const factorText = (f: number) => `×${formatNumber(f)}`;

	// ---------------------------------------------------------------- ticking off

	/** Ticks follow the product or sub-recipe, not its position, so editing the recipe can't move them. */
	const lineKey = (path: string, line: CookLine) =>
		line.kind === 'item' ? `${path}.i${line.itemId}` : `${path}.r${line.id}`;

	function toggle(set: SvelteSet<string>, key: string) {
		if (!set.delete(key)) set.add(key);
	}

	function toggleStep(key: string) {
		const wasCurrent = key === current;
		toggle(done, key);
		if (cooking && wasCurrent && current) {
			const next = current;
			requestAnimationFrame(() =>
				document.getElementById(`step-${next}`)?.scrollIntoView({
					block: 'center',
					behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
				})
			);
		}
	}

	// --------------------------------------------------------------------- timers

	let audio: AudioContext | null = null;
	let nextTimer = 1;

	function startTimer(label: string, seconds: number) {
		try {
			// created on a tap, so the alarm may play later
			audio ??= new AudioContext();
			void audio.resume();
		} catch {
			audio = null;
		}
		nextTimer = Math.max(nextTimer, ...timers.map((t) => t.id + 1));
		timers.push({
			id: nextTimer++,
			label,
			seconds,
			endsAt: Date.now() + seconds * 1000,
			rang: false
		});
		now = Date.now();
	}

	function stopTimer(timer: Timer) {
		timers = timers.filter((t) => t.id !== timer.id);
	}

	function ring(timer: Timer) {
		timer.rang = true;
		announce = nl.cook.timerRang(timer.label);
		navigator.vibrate?.([400, 200, 400, 200, 400]);
		if (!audio) return;
		try {
			for (let i = 0; i < 3; i++) {
				const at = audio.currentTime + i * 0.45;
				const osc = audio.createOscillator();
				const gain = audio.createGain();
				osc.frequency.value = 880;
				gain.gain.setValueAtTime(0.0001, at);
				gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
				gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
				osc.connect(gain).connect(audio.destination);
				osc.start(at);
				osc.stop(at + 0.32);
			}
		} catch {
			// no sound; the vibration and the screen still say it
		}
	}

	$effect(() => {
		if (!timers.length) return;
		const tick = () => {
			now = Date.now();
			for (const t of timers) if (!t.rang && t.endsAt <= now) ring(t);
		};
		tick();
		const handle = setInterval(tick, 250);
		return () => clearInterval(handle);
	});

	// ---------------------------------------------------------------- cooking mode

	$effect(() => {
		if (!cooking) return;
		let lock: WakeLockSentinel | null = null;
		let stopped = false;
		const acquire = async () => {
			try {
				lock = (await navigator.wakeLock?.request('screen')) ?? null;
				if (stopped) void lock?.release();
				awake = !!lock && !stopped;
				lock?.addEventListener('release', () => (awake = false));
			} catch {
				awake = false;
			}
		};
		const visible = () => {
			if (document.visibilityState === 'visible') void acquire();
		};
		void acquire();
		document.addEventListener('visibilitychange', visible);
		return () => {
			stopped = true;
			document.removeEventListener('visibilitychange', visible);
			void lock?.release();
			awake = false;
		};
	});

	// -------------------------------------------------------------------- actions

	/** A one-off meal, checked right away; going back from Nakijken takes it off again. */
	async function addToList() {
		const [result] = await sync.send({ id: newMutationId(), type: 'plan_meal', recipeId: id });
		if (result?.ok && 'mealId' in result.result) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved route + query string
			await goto(`${resolve('/check')}?undo=${result.result.mealId}`);
		} else toasts.show(nl.common.failed);
	}

	/** On the week menu for a day; its ingredients wait on Nakijken like any planned meal. */
	async function planOn(date: IsoDate) {
		history.back();
		const [result] = await sync.send({
			id: newMutationId(),
			type: 'plan_meal',
			recipeId: id,
			date
		});
		if (!result?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		const message = nl.week.planned(recipe.name, dayLong(date));
		if (recipe.lines.length)
			toasts.show(message, { label: nl.week.checkNow, run: () => void goto(resolve('/check')) });
		else toasts.show(message);
	}

	async function makeCopy() {
		const res = await fetch(`/api/recipes/${id}/unlink`, { method: 'POST' }).catch(() => null);
		if (!res?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.copied);
		// reload so the page starts from the (now own) recipe
		window.location.reload();
	}

	async function removeLinked() {
		if (!confirm(nl.recipe.confirmDelete)) return;
		const res = await fetch(`/api/recipes/${id}`, { method: 'DELETE' }).catch(() => null);
		if (!res?.ok) {
			toasts.show(nl.common.failed);
			return;
		}
		toasts.show(nl.recipe.deleted(recipe.name));
		await goto(resolve('/(tabs)/recipes'));
	}
</script>

<svelte:head><title>{recipe.name}</title></svelte:head>

{#snippet lines(of: CookRecipe, f: number, path: string, depth: number)}
	{#each of.lines as line, i (`${path}.${i}`)}
		{@const key = lineKey(path, line)}
		{#if line.kind === 'item'}
			{@const amount = qtyToText(lineQty(line.qty, f))}
			<li>
				<button
					type="button"
					class="ing"
					class:got={got.has(key)}
					aria-pressed={got.has(key)}
					onclick={() => toggle(got, key)}
				>
					<span class="check" aria-hidden="true"></span>
					<span class="amt">{amount}</span>
					<span class="nm">
						{line.name}
						{#if line.optional}<small>{nl.recipe.optional}</small>{/if}
					</span>
				</button>
			</li>
		{:else}
			{@const open = !collapsed.has(key)}
			<li class="sub" class:nested={depth > 0}>
				<div class="sub-head">
					<button
						type="button"
						class="sub-toggle"
						aria-expanded={line.recipe ? open : undefined}
						aria-label={nl.cook.showSub(line.name)}
						disabled={!line.recipe}
						onclick={() => toggle(collapsed, key)}
					>
						<svg
							class="chev"
							class:open={open && line.recipe}
							width="14"
							height="14"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.4"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M9 6l6 6-6 6" />
						</svg>
						<span class="amt">{factorText(f * line.multiplier)}</span>
						<span class="nm">
							{line.name}
							<small>
								{nl.recipe.isRecipe}{#if line.optional}
									· {nl.recipe.optional}{/if}
							</small>
						</span>
					</button>
					<a
						class="open-sub"
						href={resolve('/recipes/[id]', { id: String(line.id) })}
						aria-label={nl.cook.openSub(line.name)}
					>
						<svg
							width="16"
							height="16"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M7 17L17 7M9 7h8v8" />
						</svg>
					</a>
				</div>
				{#if line.recipe && open}
					<ul>
						{@render lines(line.recipe, f * line.multiplier, key, depth + 1)}
					</ul>
				{/if}
			</li>
		{/if}
	{/each}
{/snippet}

<main class:cooking class:with-timers={timers.length > 0}>
	<div class="top">
		<BackLink
			href={resolve('/(tabs)/recipes')}
			parents={['(tabs)', '/recipes/[id]', '/public/[id]']}
			label={nl.cook.back}
		/>
		{#if cooking}
			<button type="button" class="top-btn" onclick={() => (cooking = false)}>
				{nl.cook.stop}
			</button>
		{:else if !data.linked}
			<button type="button" class="top-btn" onclick={onedit}>{nl.cook.edit}</button>
		{/if}
	</div>

	<header>
		<div class="title-row">
			<h1>{recipe.name}</h1>
			{#if data.recipe}
				<IconPicker recipeId={data.recipe.id} name={data.recipe.name} icon={data.recipe.icon} />
			{/if}
		</div>
		<p class="meta">
			{#if recipe.minutes}<span>{nl.cook.minutes(recipe.minutes)}</span>{/if}
			{#if data.share}<span>{nl.cook.shared}</span>{/if}
			{#if cooking && awake}<span class="awake">{nl.cook.awake}</span>{/if}
		</p>
	</header>

	{#if data.linked}
		<div class="linked-note">
			<strong>{nl.recipe.linkedBy(data.linked.author)}</strong>
			<span>{nl.recipe.linkedHint}</span>
			<a href={resolve('/public/[id]', { id: String(data.linked.publicId) })}>
				{nl.recipe.shareView}
			</a>
		</div>
	{/if}

	{#if !cooking}
		<div class="actions">
			<button type="button" class="primary" onclick={() => (cooking = true)}>
				{nl.cook.start}
			</button>
			<button type="button" class="secondary" onclick={addToList}>{nl.recipe.addToList}</button>
			<button
				type="button"
				class="secondary wide"
				onclick={() => pushState('', { sheet: 'planDay' })}
			>
				{nl.cook.toMenu}
			</button>
		</div>
	{/if}

	<div class="servings">
		<span id="servings-label">{recipe.servings ? nl.cook.servings : nl.cook.amount}</span>
		<div class="stepper" role="group" aria-labelledby="servings-label">
			<button
				type="button"
				aria-label={nl.cook.fewer}
				disabled={recipe.servings ? (servings ?? 1) <= 1 : factorPick === FACTORS[0]}
				onclick={fewer}
			>
				−
			</button>
			<span aria-live="polite">
				{recipe.servings ? (servings ?? recipe.servings) : factorText(factorPick)}
			</span>
			<button
				type="button"
				aria-label={nl.cook.more}
				disabled={recipe.servings
					? (servings ?? 0) >= 100
					: factorPick === FACTORS[FACTORS.length - 1]}
				onclick={more}
			>
				+
			</button>
		</div>
		{#if changedServings}
			<button type="button" class="reset" onclick={resetServings}>
				{recipe.servings ? nl.cook.resetServings(recipe.servings) : nl.cook.resetFactor}
			</button>
		{/if}
	</div>

	<section aria-labelledby="ingredients-title">
		<div class="head">
			<h2 id="ingredients-title">{nl.cook.ingredients}</h2>
			<span>{nl.cook.gatherHint}</span>
		</div>
		{#if recipe.lines.length}
			<ul class="box">
				{@render lines(recipe, factor, 'r', 0)}
			</ul>
		{:else}
			<p class="empty">{nl.recipe.noIngredients}</p>
		{/if}
	</section>

	<section aria-labelledby="steps-title">
		<h2 id="steps-title">{nl.cook.steps}</h2>
		{#each sections as section (section.recipeId)}
			{#if sections.length > 1}<h3>{section.name}</h3>{/if}
			<ol class="steps">
				{#each section.steps as step, i (i)}
					{@const key = `${section.recipeId}.${i}`}
					<li
						id="step-{key}"
						class="step"
						class:done={done.has(key)}
						class:current={cooking && key === current}
					>
						<button
							type="button"
							class="num"
							aria-pressed={done.has(key)}
							aria-label={sections.length > 1
								? `${section.name}: ${nl.cook.stepDone(i + 1)}`
								: nl.cook.stepDone(i + 1)}
							onclick={() => toggleStep(key)}
						>
							<span class="dot">
								{#if done.has(key)}
									<svg
										width="26"
										height="26"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="3"
										stroke-linecap="round"
										stroke-linejoin="round"
										aria-hidden="true"
									>
										<path d="M5 12.5l4.5 4.5L19 7" />
									</svg>
								{:else}
									{i + 1}
								{/if}
							</span>
						</button>
						<p>
							{#each stepParts(step) as part, j (j)}
								{#if 'duration' in part}
									<button
										type="button"
										class="timer-chip"
										aria-label={nl.cook.startTimer(part.text)}
										onclick={() =>
											startTimer(nl.cook.timerLabel(section.name, i + 1), part.duration.seconds)}
									>
										<svg
											width="14"
											height="14"
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											stroke-width="2.2"
											stroke-linecap="round"
											aria-hidden="true"
										>
											<circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M10 2h4" />
										</svg>{part.text}
									</button>
								{:else}{part.text}{/if}
							{/each}
						</p>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="empty">{data.linked ? '' : nl.cook.noSteps}</p>
		{/each}
	</section>

	{#if recipe.originalText}
		<details>
			<summary>{nl.recipe.originalText}</summary>
			<pre>{recipe.originalText}</pre>
		</details>
	{/if}

	{#if data.usedIn.length}
		<p class="used-in">
			{nl.recipe.usedIn}:
			{#each data.usedIn as parent, i (parent.id)}
				{#if i},
				{/if}<a href={resolve('/recipes/[id]', { id: String(parent.id) })}>{parent.name}</a>
			{/each}
		</p>
	{/if}

	{#if progress}
		<button type="button" class="restart" onclick={restart}>{nl.cook.restart}</button>
	{/if}

	{#if data.linked && !cooking}
		<button type="button" class="secondary" onclick={makeCopy}>{nl.recipe.copy}</button>
		<p class="hint">{nl.recipe.copyHint}</p>
		<button type="button" class="delete" onclick={removeLinked}>{nl.recipe.removeLinked}</button>
	{/if}
</main>

{#if timers.length}
	<div class="timers" role="region" aria-label={nl.cook.timers}>
		{#each timers as timer (timer.id)}
			{@const left = (timer.endsAt - now) / 1000}
			<div class="timer" class:rang={left <= 0}>
				<span class="label">{timer.label}</span>
				<span class="clock">{left > 0 ? formatClock(left) : nl.cook.timerDone}</span>
				<button
					type="button"
					class="stop"
					aria-label={nl.cook.stopTimer(timer.label)}
					onclick={() => stopTimer(timer)}
				>
					<svg
						width="16"
						height="16"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</div>
		{/each}
	</div>
{/if}
<p class="visually-hidden" aria-live="assertive">{announce}</p>

<PlanDaySheet
	open={page.state.sheet === 'planDay'}
	title={recipe.name}
	onclose={() => history.back()}
	onpick={planOn}
/>

<style>
	main {
		max-width: 560px;
		margin: 0 auto;
		padding: 12px var(--gutter) 32px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	main.with-timers {
		padding-bottom: 180px;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.top-btn {
		min-height: var(--touch);
		padding: 0 14px;
		border: 1px solid var(--c-border-strong);
		border-radius: 10px;
		background: var(--c-surface);
		color: var(--c-ink);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	header h1 {
		flex: 1;
		min-width: 0;
		font-size: 30px;
		line-height: 1.15;
	}

	.title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 10px 12px;
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		margin: 6px 0 0;
		font-size: 14px;
		color: var(--c-muted);
	}

	.meta:empty {
		display: none;
	}

	.awake {
		color: var(--c-primary-dark);
		font-weight: 500;
	}

	.linked-note {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 14px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
		font-size: 14px;
	}

	.linked-note a {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		font-weight: 600;
	}

	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}

	.actions .wide {
		grid-column: 1 / -1;
	}

	.primary,
	.secondary {
		height: 48px;
		border-radius: var(--radius);
		font-size: 15px;
		font-weight: 600;
		cursor: pointer;
	}

	.primary {
		border: 0;
		background: var(--c-primary-fill);
		color: var(--c-on-fill);
	}

	.secondary {
		border: 1px solid var(--c-primary);
		background: var(--c-surface);
		color: var(--c-primary-dark);
	}

	.servings {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px;
		font-size: 14px;
		font-weight: 600;
	}

	.stepper {
		display: flex;
		align-items: center;
		height: 44px;
		border: 1px solid var(--c-border-strong);
		border-radius: var(--radius);
		background: var(--c-surface);
	}

	.stepper button {
		width: 44px;
		height: 42px;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 18px;
		font-weight: 600;
		cursor: pointer;
	}

	.stepper button:disabled {
		color: var(--c-control);
		cursor: default;
	}

	.stepper span {
		min-width: 32px;
		text-align: center;
		font-weight: 600;
	}

	.reset {
		min-height: var(--touch);
		padding: 0 6px;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		font-size: 12px;
		color: var(--c-muted);
	}

	h2 {
		font-family: var(--font-body);
		font-size: 13px;
		font-weight: 600;
		color: var(--c-ink);
	}

	h3 {
		margin: 10px 0 0;
		font-family: var(--font-body);
		font-size: 15px;
		font-weight: 600;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.box {
		background: var(--c-surface);
		border-radius: var(--radius-lg);
		border: 1px solid var(--c-border);
		overflow: hidden;
	}

	.box li {
		border-bottom: 1px solid var(--c-border);
	}

	.box li:last-child,
	.box ul li:last-child {
		border-bottom: 0;
	}

	.sub ul {
		border-top: 1px solid var(--c-border);
		background: var(--c-ground);
	}

	.sub ul .ing,
	.sub ul .sub-head {
		padding-left: 26px;
	}

	.sub.nested ul .ing,
	.sub.nested ul .sub-head {
		padding-left: 44px;
	}

	.ing,
	.sub-toggle {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 50px;
		padding: 6px 12px;
		border: 0;
		background: none;
		color: var(--c-ink);
		font-size: 15px;
		text-align: left;
		cursor: pointer;
	}

	.check {
		flex: none;
		width: 20px;
		height: 20px;
		border: 2px solid var(--c-control);
		border-radius: 6px;
	}

	.ing.got .check {
		border-color: var(--c-primary);
		background: var(--c-primary-fill)
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7'/%3E%3C/svg%3E")
			center / 14px no-repeat;
	}

	.ing.got .amt,
	.ing.got .nm {
		color: var(--c-muted);
		text-decoration: line-through;
	}

	.amt {
		flex: none;
		width: 72px;
		font-weight: 600;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}

	.nm {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.nm small {
		font-size: 11px;
		color: var(--c-muted);
		text-decoration: none;
	}

	.sub-head {
		display: flex;
		align-items: center;
	}

	.sub-toggle {
		flex: 1;
		min-width: 0;
		gap: 6px;
	}

	.sub-toggle:disabled {
		cursor: default;
	}

	.chev {
		flex: none;
		width: 20px;
		color: var(--c-muted);
		transition: transform 120ms;
	}

	.chev.open {
		transform: rotate(90deg);
	}

	.sub-toggle .amt {
		width: 66px;
	}

	.open-sub {
		flex: none;
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		color: var(--c-muted);
	}

	.steps {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.step {
		display: flex;
		align-items: flex-start;
		gap: 6px;
		padding: 8px 10px 8px 0;
		border-radius: var(--radius);
	}

	.step p {
		margin: 0;
		font-size: 16px;
		line-height: 1.5;
	}

	.step.done p {
		color: var(--c-muted);
	}

	.step.current {
		background: var(--c-primary-tint);
	}

	/* a big, faint number whose top lines up with the first line of the step */
	.num {
		flex: none;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		width: var(--touch);
		min-height: var(--touch);
		padding: 0;
		border: 0;
		background: none;
		color: var(--c-primary-dark);
		font-family: var(--font-heading);
		font-size: 30px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}

	.dot {
		display: block;
		margin-top: -2px;
		opacity: 0.4;
		transition: opacity 120ms;
	}

	.num:hover .dot,
	.step.current .dot {
		opacity: 1;
	}

	.step.done .dot {
		margin-top: 0;
		opacity: 1;
		color: var(--c-primary);
	}

	/* fits inside the line (no taller than the text), so pills on adjacent lines can't touch */
	.timer-chip {
		position: relative;
		display: inline;
		padding: 0 7px 0 5px;
		border: 1px solid var(--c-primary);
		border-radius: 999px;
		background: var(--c-primary-tint);
		color: var(--c-primary-dark);
		font: inherit;
		font-weight: 600;
		line-height: inherit;
		white-space: nowrap;
		cursor: pointer;
	}

	.timer-chip svg {
		margin-right: 3px;
		vertical-align: -2px;
	}

	/* a taller tap area than the pill shows */
	.timer-chip::before {
		content: '';
		position: absolute;
		inset: -6px -2px;
	}

	.empty,
	.hint,
	.used-in {
		margin: 0;
		font-size: 14px;
		color: var(--c-muted);
	}

	details {
		border: 1px solid var(--c-border);
		border-radius: var(--radius);
		background: var(--c-surface);
	}

	summary {
		display: flex;
		align-items: center;
		min-height: 46px;
		padding: 0 14px;
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	pre {
		margin: 0 14px 14px;
		white-space: pre-wrap;
		font-family: var(--font-body);
		font-size: 14px;
		color: var(--c-muted);
	}

	.restart,
	.delete {
		align-self: center;
		min-height: var(--touch);
		padding: 0 10px;
		border: 0;
		background: none;
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
	}

	.restart {
		color: var(--c-primary-dark);
	}

	.delete {
		color: var(--c-warn);
	}

	/* cooking: larger type for reading at arm's length */
	.cooking .step p {
		font-size: 19px;
		line-height: 1.5;
	}

	.cooking .ing {
		font-size: 17px;
	}

	.timers {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 20;
		display: flex;
		flex-direction: column;
		gap: 6px;
		max-width: 560px;
		margin: 0 auto;
		padding: 10px var(--gutter) calc(10px + env(safe-area-inset-bottom));
		background: var(--c-surface);
		border-top: 1px solid var(--c-border);
		box-shadow: 0 -6px 20px rgb(0 0 0 / 0.08);
	}

	.timer {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-left: 12px;
		border-radius: var(--radius);
		background: var(--c-primary-tint);
	}

	.timer .label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 14px;
	}

	.timer .clock {
		font-size: 20px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--c-primary-dark);
	}

	.timer.rang {
		background: var(--c-warn-fill);
		color: var(--c-on-fill);
	}

	.timer.rang .clock {
		color: var(--c-on-fill);
	}

	@media (prefers-reduced-motion: no-preference) {
		.timer.rang {
			animation: pulse 1s ease-in-out infinite alternate;
		}
	}

	@keyframes pulse {
		to {
			opacity: 0.7;
		}
	}

	.stop {
		flex: none;
		width: var(--touch);
		height: var(--touch);
		border: 0;
		background: none;
		color: inherit;
		cursor: pointer;
	}
</style>

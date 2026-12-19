<!--
	A recipe to read and cook from: amounts for the servings on screen (not saved), sub-recipes
	expanded in place, the method as numbered steps with timers, and a cooking mode that keeps
	the screen on. What is ticked off lives in this tab only (sessionStorage), never in the log.
	Used for the family's recipes and for shared ones (/public); each page brings its own buttons.
-->
<script lang="ts" module>
	/** A button next to Koken or under the recipe. */
	export interface ViewerAction {
		label: string;
		onclick: () => void;
		disabled?: boolean;
		/** the full width of the row */
		wide?: boolean;
	}
</script>

<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { SvelteSet } from 'svelte/reactivity';
	import BackLink from '#lib/components/BackLink.svelte';
	import {
		FACTORS,
		formatClock,
		lineQty,
		servingsFactor,
		findDurations,
		stepParts,
		stepSections,
		type CookLine,
		type CookRecipe
	} from '#lib/cooking.ts';
	import { structuredDefault } from '#lib/client/structured.ts';
	import Timeline from '#lib/components/Timeline.svelte';
	import { meanwhile, schedule } from '#lib/schedule.ts';
	import { qtyToText } from '#lib/format.ts';
	import { ingredientGroups, structuredSections, type StructuredStep } from '#lib/structured.ts';
	import { t } from '#lib/i18n/index.ts';
	import { formatNumber } from '#lib/quantity.ts';

	type Variant = 'written' | 'structured';

	interface Timer {
		id: number;
		label: string;
		seconds: number;
		endsAt: number;
		/** the alarm went off */
		rang: boolean;
	}

	interface Saved {
		/** Which method is shown; kept while this recipe is open in the tab */
		variant?: Variant;
		servings: number | null;
		factor: number;
		got: string[];
		done: string[];
		collapsed: string[];
		timers: Timer[];
	}

	interface Props {
		recipe: CookRecipe;
		/** where this recipe's progress is kept in the tab */
		storageKey: string;
		back: { href: string; parents: string[]; label: string };
		/** where a sub-recipe's ↗ goes */
		subHref: (id: number) => string;
		/** shows Bewerken */
		onedit?: () => void;
		/** shows the share icon left of Bewerken: the public page's link */
		onshare?: () => void;
		/** next to the title: the icon picker, or just the icon */
		icon?: Snippet;
		/** under the title: the family's stars */
		rating?: Snippet;
		/** under the title, out of the way while cooking: the photo of the result, if any */
		photo?: Snippet;
		/** after the time: "Gedeeld met iedereen", "door Lies" */
		meta?: string[];
		/** a note under the title, such as who shares a linked recipe */
		notice?: { title: string; text: string; link?: { href: string; label: string } } | null;
		/** next to Koken */
		actions?: ViewerAction[];
		/** under the recipe, with an optional hint, and a red one last */
		below?: ViewerAction[];
		belowHint?: string;
		danger?: ViewerAction | null;
		usedIn?: { id: number; name: string; href: string }[];
		/** shown without a method; empty hides it */
		noSteps?: string;
		/** at the end, before the buttons under the recipe (the page's own markup) */
		children?: Snippet;
		/**
		 * The family's "Volgende keer" note: rendered under the title (`top`) and under the method
		 * (`end`); `finished` once every step is ticked off in cooking mode.
		 */
		note?: Snippet<[{ place: 'top' | 'end'; finished: boolean }]>;
	}

	let {
		recipe,
		storageKey,
		back,
		subHref,
		onedit,
		onshare,
		icon,
		rating,
		photo,
		meta = [],
		notice = null,
		actions = [],
		below = [],
		belowHint,
		danger = null,
		usedIn = [],
		noSteps = t.cook.noSteps,
		children,
		note
	}: Props = $props();

	let servings = $state<number | null>(untrack(() => recipe.servings));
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

	// "Zoals geschreven" or "Gestructureerd" (only when the recipe has a structure). The
	// device setting picks the default; a stale structure opens as written.
	const hasStructure = $derived(!!recipe.structure);
	let variantPick = $state<Variant | null>(null);
	let variantDefault = $state<Variant>('written');
	const variant = $derived<Variant>(hasStructure ? (variantPick ?? variantDefault) : 'written');
	const structured = $derived(variant === 'structured' ? structuredSections(recipe, factor) : []);
	const groups = $derived(variant === 'structured' ? ingredientGroups(recipe) : []);
	/** one cook's plan: the estimate, the timeline and "Intussen" */
	const plan = $derived(variant === 'structured' ? schedule(structured) : null);
	const showTimeline = $derived(
		!!plan?.total &&
			(structured.length > 1 || structured.some((s) => s.steps.some((st) => st.handsOff)))
	);

	function goToStep(key: string) {
		document.getElementById(`step-${key}`)?.scrollIntoView({
			block: 'center',
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
	}

	const stepKeys = $derived(
		variant === 'structured'
			? structured.flatMap((s) => s.steps.map((st) => st.key))
			: sections.flatMap((s) => s.steps.map((_, i) => `${s.recipeId}.${i}`))
	);
	const current = $derived(stepKeys.find((k) => !done.has(k)) ?? null);
	const finished = $derived(cooking && stepKeys.length > 0 && current === null);
	const progress = $derived(got.size + done.size + timers.length > 0);
	const changedServings = $derived(
		recipe.servings ? servings !== recipe.servings : factorPick !== 1
	);

	// ---------------------------------------------------------- keep progress in this tab

	onMount(() => {
		if (structuredDefault() && !recipe.structureStale) variantDefault = 'structured';
		try {
			const raw = sessionStorage.getItem(storageKey);
			if (raw) {
				const saved = JSON.parse(raw) as Saved;
				if (saved.variant) variantPick = saved.variant;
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
			variant: variantPick ?? undefined,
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
		announce = t.cook.timerRang(timer.label);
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
</script>

<svelte:head><title>{recipe.name}</title></svelte:head>

{#snippet lines(of: CookRecipe, f: number, path: string, depth: number)}
	{#each of.lines as line, i (`${path}.${i}`)}
		{@render lineRow(line, f, path, depth, null)}
	{/each}
{/snippet}

{#snippet lineRow(line: CookLine, f: number, path: string, depth: number, prep: string | null)}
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
					{#if line.optional}<small>{t.recipe.optional}</small>{/if}
					{#if prep}<small class="prep">{prep}</small>{/if}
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
					aria-label={t.cook.showSub(line.name)}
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
							{line.optional ? `${t.recipe.isRecipe} · ${t.recipe.optional}` : t.recipe.isRecipe}
						</small>
					</span>
				</button>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pages pass resolved hrefs -->
				<a class="open-sub" href={subHref(line.id)} aria-label={t.cook.openSub(line.name)}>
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
{/snippet}

{#snippet stepRow(
	key: string,
	i: number,
	name: string,
	multi: boolean,
	text: string,
	st: StructuredStep | null
)}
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
			aria-label={multi ? `${name}: ${t.cook.stepDone(i + 1)}` : t.cook.stepDone(i + 1)}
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
		<div class="body">
			<p>
				{#if st?.handsOff}<span class="wait">{t.cook.handsOff}</span>{/if}
				{#each stepParts(text) as part, j (j)}
					{#if 'duration' in part}
						<button
							type="button"
							class="timer-chip"
							aria-label={t.cook.startTimer(part.text)}
							onclick={() => startTimer(t.cook.timerLabel(name, i + 1), part.duration.seconds)}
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
			{#if st && (st.uses.length || (st.minutes && !findDurations(text).length))}
				<div class="uses">
					{#if st.minutes && !findDurations(text).length && !st.handsOff}
						<!-- work takes about this long: an estimate, not something to time -->
						<span class="estimate">{t.cook.estimate(t.cook.minutes(st.minutes))}</span>
					{:else if st.minutes && !findDurations(text).length}
						<button
							type="button"
							class="timer-chip"
							aria-label={t.cook.startTimer(t.cook.minutes(st.minutes))}
							onclick={() => startTimer(t.cook.timerLabel(name, i + 1), st.minutes! * 60)}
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
							</svg>{t.cook.minutes(st.minutes)}
						</button>
					{/if}
					{#each st.uses as use, u (u)}
						<span class="use" class:sub={use.recipe}>
							{#if use.qty}<b>{qtyToText(use.qty)}</b>{/if}
							{use.name}{#if use.prep}<small>{use.prep}</small>{/if}
						</span>
					{/each}
				</div>
			{/if}
			{#if st && plan && !done.has(key)}
				{@const other = meanwhile(structured, plan, key, done)}
				{#if other}
					<button
						type="button"
						class="meanwhile"
						aria-label={t.cook.meanwhileGo(other.section)}
						onclick={() => goToStep(other.key)}
					>
						<b>{t.cook.meanwhile}</b>
						<span>{other.section}: {other.step.text}</span>
					</button>
				{/if}
			{/if}
		</div>
	</li>
{/snippet}

<main class:cooking class:with-timers={timers.length > 0}>
	<div class="top">
		<BackLink href={back.href} parents={back.parents} label={back.label} />
		{#if cooking}
			<button type="button" class="top-btn" onclick={() => (cooking = false)}>
				{t.cook.stop}
			</button>
		{:else if onedit || onshare}
			<div class="top-actions">
				{#if onshare}
					<button
						type="button"
						class="top-btn share-btn"
						onclick={onshare}
						aria-label={t.shared.shareLink}
						title={t.shared.shareLink}
					>
						<svg
							width="20"
							height="20"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="M12 3v12M8 7l4-4 4 4" />
							<path
								d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"
							/>
						</svg>
					</button>
				{/if}
				{#if onedit}
					<button type="button" class="top-btn" onclick={onedit}>{t.cook.edit}</button>
				{/if}
			</div>
		{/if}
	</div>

	<header>
		<div class="title-row">
			<h1>{recipe.name}</h1>
			{@render icon?.()}
		</div>
		<p class="meta">
			{#if recipe.minutes}<span>{t.cook.minutes(recipe.minutes)}</span>
			{:else if plan?.total}<span>{t.cook.estimate(t.cook.minutes(plan.total))}</span>{/if}
			{#each meta as bit (bit)}<span>{bit}</span>{/each}
			{#if cooking && awake}<span class="awake">{t.cook.awake}</span>{/if}
		</p>
		{@render rating?.()}
	</header>

	{#if !cooking}{@render photo?.()}{/if}

	{#if notice}
		<div class="linked-note">
			<strong>{notice.title}</strong>
			<span>{notice.text}</span>
			{#if notice.link}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pages pass resolved hrefs -->
				<a href={notice.link.href}>{notice.link.label}</a>
			{/if}
		</div>
	{/if}

	{@render note?.({ place: 'top', finished })}

	{#if !cooking}
		<div class="actions">
			<button type="button" class="primary" onclick={() => (cooking = true)}>
				{t.cook.start}
			</button>
			{#each actions as action (action.label)}
				<button
					type="button"
					class="secondary"
					class:wide={action.wide}
					disabled={action.disabled}
					onclick={action.onclick}
				>
					{action.label}
				</button>
			{/each}
		</div>
	{/if}

	<div class="servings">
		<span id="servings-label">{recipe.servings ? t.cook.servings : t.cook.amount}</span>
		<div class="stepper" role="group" aria-labelledby="servings-label">
			<button
				type="button"
				aria-label={t.cook.fewer}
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
				aria-label={t.cook.more}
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
				{recipe.servings ? t.cook.resetServings(recipe.servings) : t.cook.resetFactor}
			</button>
		{/if}
	</div>

	<section aria-labelledby="ingredients-title">
		<div class="head">
			<h2 id="ingredients-title">{t.cook.ingredients}</h2>
			<span>{t.cook.gatherHint}</span>
		</div>
		{#if recipe.lines.length && variant === 'structured'}
			{#each groups as group (group.key)}
				{#if groups.length > 1}<h3 class="group">{group.name ?? t.cook.otherIngredients}</h3>{/if}
				<ul class="box">
					{#each group.lines as l (l.index)}
						{@render lineRow(l.line, factor, 'r', 0, l.prep)}
					{/each}
				</ul>
			{/each}
		{:else if recipe.lines.length}
			<ul class="box">
				{@render lines(recipe, factor, 'r', 0)}
			</ul>
		{:else}
			<p class="empty">{t.recipe.noIngredients}</p>
		{/if}
	</section>

	<section aria-labelledby="steps-title">
		<div class="head method-head">
			<h2 id="steps-title">{t.cook.steps}</h2>
			{#if hasStructure}
				<div class="variant" role="radiogroup" aria-label={t.cook.variant}>
					{#each [['written', t.cook.written], ['structured', t.cook.structured]] as const as [value, label] (value)}
						<button
							type="button"
							role="radio"
							aria-checked={variant === value}
							onclick={() => (variantPick = value)}
						>
							{label}
						</button>
					{/each}
				</div>
			{/if}
		</div>
		{#if variant === 'structured'}
			{#if recipe.structureStale}<p class="stale">{t.cook.structureStale}</p>{/if}
			{#if plan && showTimeline}<Timeline sections={structured} {plan} />{/if}
			{#each structured as section (section.key)}
				{#if structured.length > 1}<h3>{section.name}</h3>{/if}
				<ol class="steps">
					{#each section.steps as st, i (st.key)}
						{@render stepRow(st.key, i, section.name, structured.length > 1, st.text, st)}
					{/each}
				</ol>
			{/each}
		{:else}
			{#each sections as section (section.recipeId)}
				{#if sections.length > 1}<h3>{section.name}</h3>{/if}
				<ol class="steps">
					{#each section.steps as step, i (i)}
						{@const key = `${section.recipeId}.${i}`}
						{@render stepRow(key, i, section.name, sections.length > 1, step, null)}
					{/each}
				</ol>
			{:else}
				{#if noSteps}<p class="empty">{noSteps}</p>{/if}
			{/each}
		{/if}
	</section>

	{@render note?.({ place: 'end', finished })}

	{#if recipe.originalText}
		<details>
			<summary>{t.recipe.originalText}</summary>
			<pre>{recipe.originalText}</pre>
		</details>
	{/if}

	{#if usedIn.length}
		<p class="used-in">
			{t.recipe.usedIn}:
			{#each usedIn as parent, i (parent.id)}
				{#if i},
				{/if}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- pages pass resolved hrefs -->
				<a href={parent.href}>{parent.name}</a>
			{/each}
		</p>
	{/if}

	{#if progress}
		<button type="button" class="restart" onclick={restart}>{t.cook.restart}</button>
	{/if}

	{@render children?.()}

	{#if !cooking}
		{#each below as action (action.label)}
			<button type="button" class="secondary" disabled={action.disabled} onclick={action.onclick}>
				{action.label}
			</button>
		{/each}
		{#if belowHint}<p class="hint">{belowHint}</p>{/if}
		{#if danger}
			<button type="button" class="delete" disabled={danger.disabled} onclick={danger.onclick}>
				{danger.label}
			</button>
		{/if}
	{/if}
</main>

{#if timers.length}
	<div class="timers" role="region" aria-label={t.cook.timers}>
		{#each timers as timer (timer.id)}
			{@const left = (timer.endsAt - now) / 1000}
			<div class="timer" class:rang={left <= 0}>
				<span class="label">{timer.label}</span>
				<span class="clock">{left > 0 ? formatClock(left) : t.cook.timerDone}</span>
				<button
					type="button"
					class="stop"
					aria-label={t.cook.stopTimer(timer.label)}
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

	.top-actions {
		display: flex;
		gap: 8px;
	}

	.share-btn {
		display: grid;
		place-items: center;
		min-width: var(--touch);
		padding: 0;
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

	.step .body {
		flex: 1;
		min-width: 0;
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
	/* The method's two variants */
	.method-head {
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.variant {
		display: flex;
		padding: 2px;
		border-radius: 12px;
		background: var(--c-ground);
		border: 1px solid var(--c-border);
	}

	.variant button {
		min-height: 40px;
		padding: 0 10px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: var(--c-muted-strong);
		font-size: 13px;
		font-weight: 500;
		cursor: pointer;
	}

	.variant button[aria-checked='true'] {
		background: var(--c-surface);
		color: var(--c-ink);
		font-weight: 600;
		box-shadow: 0 0 0 1px var(--c-border-strong);
	}

	.stale {
		margin: 0;
		padding: 10px 12px;
		border-radius: var(--radius);
		background: var(--c-warn-tint);
		color: var(--c-warn-ink);
		font-size: 13px;
	}

	h3.group {
		margin: 4px 0 -4px;
		font-size: 13px;
		color: var(--c-muted-strong);
	}

	.nm small.prep {
		font-style: italic;
	}

	.wait {
		display: inline-block;
		margin-right: 6px;
		padding: 0 6px;
		border-radius: 6px;
		background: var(--c-ground);
		border: 1px dashed var(--c-border-strong);
		color: var(--c-muted-strong);
		font-size: 0.8em;
		font-weight: 600;
		vertical-align: 1px;
	}

	.uses {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 6px;
	}

	.use {
		display: inline-flex;
		align-items: baseline;
		gap: 4px;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--c-surface);
		border: 1px solid var(--c-border);
		font-size: 13px;
	}

	.use.sub {
		border-style: dashed;
	}

	.use small {
		color: var(--c-muted);
		font-style: italic;
	}

	.meanwhile {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		width: 100%;
		min-height: var(--touch);
		margin-top: 8px;
		padding: 8px 12px;
		border: 1px solid var(--c-primary-border);
		border-radius: var(--radius);
		background: var(--c-primary-tint);
		color: var(--c-ink);
		font-size: 14px;
		text-align: left;
		cursor: pointer;
	}

	.meanwhile b {
		font-size: 12px;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--c-primary-dark);
	}

	.estimate {
		font-size: 13px;
		font-weight: 600;
		color: var(--c-muted-strong);
		white-space: nowrap;
	}

	.uses .timer-chip {
		font-size: 13px;
	}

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

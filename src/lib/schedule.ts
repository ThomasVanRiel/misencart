/**
 * Planning a structured recipe for one cook (M14): waiting steps (simmering, oven) run on
 * their own, active steps one at a time. Gives the estimated total, a timeline per section and
 * what to do meanwhile ("Intussen"). Pure.
 */
import type { StructuredSection, StructuredStep } from './structured';

/** Show an estimate only when at least this share of steps has a duration. */
export const ESTIMATE_MIN_KNOWN = 0.75;
/** "Intussen" only for waits at least this long (minutes). */
export const MEANWHILE_MIN_MINUTES = 5;

export interface Slot {
	key: string;
	section: string;
	start: number;
	end: number;
	handsOff: boolean;
	/** the step has no duration (drawn as a short mark) */
	unknown: boolean;
}

export interface Schedule {
	slots: Map<string, Slot>;
	/** minutes, or null when too few steps have a duration */
	total: number | null;
}

/**
 * List scheduling: whenever the cook is free, start the ready active step that can start
 * earliest (ties: the one with the longest path after it); waiting steps start as soon as
 * what they wait for is done. Unknown durations count as 0. Steps waiting on an unknown key
 * (a stale structure) ignore it.
 */
export function schedule(sections: StructuredSection[]): Schedule {
	const steps = new Map<string, { step: StructuredStep; section: string }>();
	for (const sec of sections)
		for (const step of sec.steps) steps.set(step.key, { step, section: sec.key });
	const deps = new Map(
		[...steps].map(([k, { step }]) => [k, step.deps.filter((d) => steps.has(d) && d !== k)])
	);
	const length = (k: string) => steps.get(k)!.step.minutes ?? 0;

	// longest path from a step to the end, its own duration included (priority)
	const dependents = new Map<string, string[]>([...steps.keys()].map((k) => [k, []]));
	for (const [k, ds] of deps) for (const d of ds) dependents.get(d)!.push(k);
	const tail = new Map<string, number>();
	const tailOf = (k: string, guard = new Set<string>()): number => {
		if (tail.has(k)) return tail.get(k)!;
		if (guard.has(k)) return 0; // a loop can't be stored; be safe anyway
		guard.add(k);
		const t = length(k) + Math.max(0, ...dependents.get(k)!.map((d) => tailOf(d, guard)));
		tail.set(k, t);
		return t;
	};

	const slots = new Map<string, Slot>();
	let cookFree = 0;
	const readyAt = (k: string) => Math.max(0, ...deps.get(k)!.map((d) => slots.get(d)!.end));
	const isReady = (k: string) => !slots.has(k) && deps.get(k)!.every((d) => slots.has(d));
	const place = (k: string, start: number) => {
		const { step, section } = steps.get(k)!;
		slots.set(k, {
			key: k,
			section,
			start,
			end: start + length(k),
			handsOff: step.handsOff,
			unknown: step.minutes === null
		});
	};

	while (slots.size < steps.size) {
		const ready = [...steps.keys()].filter(isReady);
		if (!ready.length) {
			// only a loop is left: put the rest after everything (never stored, but don't hang)
			const end = Math.max(cookFree, ...[...slots.values()].map((s) => s.end));
			for (const k of steps.keys()) if (!slots.has(k)) place(k, end);
			break;
		}
		const waits = ready.filter((k) => steps.get(k)!.step.handsOff);
		if (waits.length) {
			for (const k of waits) place(k, readyAt(k));
			continue;
		}
		const next = ready
			.map((k) => ({ k, start: Math.max(cookFree, readyAt(k)) }))
			.sort((a, b) => a.start - b.start || tailOf(b.k) - tailOf(a.k))[0];
		place(next.k, next.start);
		cookFree = slots.get(next.k)!.end;
	}

	const all = [...steps.values()];
	const known = all.filter((s) => s.step.minutes !== null).length;
	const total =
		all.length && known / all.length >= ESTIMATE_MIN_KNOWN
			? Math.max(0, ...[...slots.values()].map((s) => s.end))
			: null;
	return { slots, total };
}

/**
 * "Intussen": while a waiting step runs, the first active step (by plan) that neither waits
 * for it nor has to come before it, and isn't done yet.
 */
export function meanwhile(
	sections: StructuredSection[],
	plan: Schedule,
	key: string,
	done: ReadonlySet<string>
): { key: string; section: string; step: StructuredStep } | null {
	const all = sections.flatMap((sec) => sec.steps.map((step) => ({ step, section: sec.name })));
	const byKey = new Map(all.map((s) => [s.step.key, s]));
	const wait = byKey.get(key)?.step;
	if (!wait?.handsOff || (wait.minutes ?? 0) < MEANWHILE_MIN_MINUTES) return null;

	const closure = (start: string, next: (k: string) => string[]) => {
		const seen = new Set<string>();
		const stack = [start];
		while (stack.length) {
			for (const n of next(stack.pop()!)) {
				if (seen.has(n)) continue;
				seen.add(n);
				stack.push(n);
			}
		}
		return seen;
	};
	const before = closure(key, (k) => byKey.get(k)?.step.deps ?? []);
	const after = closure(key, (k) =>
		all.filter((s) => s.step.deps.includes(k)).map((s) => s.step.key)
	);
	const options = all
		.filter(
			(s) =>
				s.step.key !== key &&
				!s.step.handsOff &&
				!done.has(s.step.key) &&
				!before.has(s.step.key) &&
				!after.has(s.step.key)
		)
		.sort(
			(a, b) => (plan.slots.get(a.step.key)?.start ?? 0) - (plan.slots.get(b.step.key)?.start ?? 0)
		);
	const pick = options[0];
	return pick ? { key: pick.step.key, section: pick.section, step: pick.step } : null;
}

import { describe, expect, it } from 'vitest';
import { meanwhile, schedule } from './schedule';
import type { StructuredSection } from './structured';

const st = (key: string, minutes: number | null, deps: string[] = [], handsOff = false) => ({
	key,
	id: key,
	text: key,
	minutes,
	handsOff,
	uses: [],
	deps
});
const sec = (key: string, steps: ReturnType<typeof st>[]): StructuredSection => ({
	key,
	name: key,
	written: false,
	steps
});

// the demo lasagne: bolognese (15 active, 60 simmer), bechamel (10 active), then assemble,
// preheat after the bolognese, bake 40, rest 10
const lasagne = [
	sec('bolo', [st('chop', 8), st('fry', 7, ['chop']), st('simmer', 60, ['fry'], true)]),
	sec('bech', [st('roux', 3), st('milk', 6, ['roux'])]),
	sec('af', [
		st('oven', 15, ['simmer'], true),
		st('layers', 10, ['simmer', 'milk']),
		st('bake', 40, ['layers', 'oven'], true),
		st('rest', 10, ['bake'], true)
	])
];

describe('schedule', () => {
	it('lets waits overlap and does active work one at a time', () => {
		const plan = schedule(lasagne);
		const at = (k: string) => [plan.slots.get(k)!.start, plan.slots.get(k)!.end];
		// the bolognese goes first (longest path after it); the bechamel fits in the simmering
		expect(at('chop')).toEqual([0, 8]);
		expect(at('fry')).toEqual([8, 15]);
		expect(at('simmer')).toEqual([15, 75]);
		expect(at('roux')).toEqual([15, 18]);
		expect(at('milk')).toEqual([18, 24]);
		expect(at('oven')).toEqual([75, 90]);
		expect(at('layers')).toEqual([75, 85]);
		expect(at('bake')).toEqual([90, 130]);
		expect(plan.total).toBe(140);
	});

	it('never has the cook doing two active steps at once', () => {
		const plan = schedule([sec('a', [st('a1', 10), st('a2', 10)]), sec('b', [st('b1', 10)])]);
		const active = [...plan.slots.values()].sort((x, y) => x.start - y.start);
		for (let i = 1; i < active.length; i++)
			expect(active[i].start).toBeGreaterThanOrEqual(active[i - 1].end);
		expect(plan.total).toBe(30);
	});

	it('gives no total when too few steps have a duration', () => {
		expect(schedule([sec('a', [st('a1', 10), st('a2', null, ['a1'])])]).total).toBeNull();
		expect(schedule([]).total).toBeNull();
	});

	it('ignores dependencies on steps that are gone', () => {
		const plan = schedule([sec('a', [st('a1', 5, ['gone'])])]);
		expect(plan.slots.get('a1')!.start).toBe(0);
	});
});

describe('meanwhile', () => {
	const plan = schedule(lasagne);
	it('suggests an independent active step during a long wait', () => {
		expect(meanwhile(lasagne, plan, 'simmer', new Set())?.key).toBe('roux');
		expect(meanwhile(lasagne, plan, 'simmer', new Set(['roux']))?.key).toBe('milk');
	});

	it('suggests nothing for active or short steps, or when nothing is left', () => {
		expect(meanwhile(lasagne, plan, 'chop', new Set())).toBeNull();
		// during baking, everything else either came before or comes after
		expect(meanwhile(lasagne, plan, 'bake', new Set())).toBeNull();
		expect(meanwhile(lasagne, plan, 'simmer', new Set(['roux', 'milk']))).toBeNull();
	});
});

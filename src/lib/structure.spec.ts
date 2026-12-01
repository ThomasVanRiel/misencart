import { describe, expect, it } from 'vitest';
import {
	dependencies,
	readStructure,
	structureSource,
	validateStructure,
	type RecipeStructure
} from './structure';

// lasagne: L1 bolognese, L2 bechamel, L3 lasagnevellen, L4 kaas
const lines = [
	{ kind: 'recipe' as const },
	{ kind: 'recipe' as const },
	{ kind: 'item' as const },
	{ kind: 'item' as const }
];
const lasagne = {
	parts: [
		{ id: 'bolognese', name: 'Bolognese', recipe: 'L1' },
		{ id: 'bechamel', name: 'Bechamel', recipe: 'L2' },
		{
			id: 'afwerken',
			name: 'Afwerken',
			steps: [
				{
					id: 'oven',
					text: 'Verwarm de oven voor op 200 °C.',
					minutes: 15,
					handsOff: true,
					after: []
				},
				{
					id: 'lagen',
					text: 'Leg laagjes bolognese, vellen en bechamel.',
					uses: [{ ref: 'L1' }, { ref: 'L3' }, { ref: 'L2' }],
					minutes: 10,
					after: ['bolognese', 'bechamel']
				},
				{
					id: 'bakken',
					text: 'Strooi de kaas erover en bak 40 minuten.',
					uses: [{ ref: 'L4', prep: 'geraspt' }],
					minutes: 40,
					handsOff: true,
					after: ['lagen', 'oven']
				},
				{ id: 'rusten', text: 'Laat 10 min rusten.', minutes: 10, handsOff: true }
			]
		}
	]
};

describe('validateStructure', () => {
	it('accepts a good structure, fills in defaults and sets the source', () => {
		const s = validateStructure(lasagne, lines, 'abc') as RecipeStructure;
		expect(typeof s).toBe('object');
		expect(s.source).toBe('abc');
		expect(s.parts[0]).toEqual({ id: 'bolognese', name: 'Bolognese', recipe: 'L1', steps: [] });
		const rusten = s.parts[2].steps[3];
		expect(rusten).toEqual({
			id: 'rusten',
			text: 'Laat 10 min rusten.',
			uses: [],
			minutes: 10,
			handsOff: true,
			after: null
		});
		expect(s.parts[2].steps[2].uses).toEqual([{ ref: 'L4', prep: 'geraspt' }]);
	});

	it('refuses unknown refs, ids and bad sub-recipe parts', () => {
		const step = (extra: object) => ({
			parts: [{ id: 'p', name: 'P', steps: [{ id: 's', text: 'x', ...extra }] }]
		});
		expect(validateStructure(step({ uses: [{ ref: 'L9' }] }), lines, 'x')).toMatch(/unknown ref/);
		expect(validateStructure(step({ after: ['nope'] }), lines, 'x')).toMatch(/doesn't exist/);
		expect(validateStructure(step({ minutes: -1 }), lines, 'x')).toMatch(/minutes/);
		expect(
			validateStructure({ parts: [{ id: 'p', name: 'P', recipe: 'L3' }] }, lines, 'x')
		).toMatch(/sub-recipe line/);
		expect(
			validateStructure(
				{
					parts: [
						{ id: 'a', name: 'A', recipe: 'L1' },
						{ id: 'b', name: 'B', recipe: 'L1' }
					]
				},
				lines,
				'x'
			)
		).toMatch(/two parts/);
		expect(
			validateStructure(
				{ parts: [{ id: 'p', name: 'P', steps: [{ id: 'p', text: 'x' }] }] },
				lines,
				'x'
			)
		).toMatch(/duplicate id/);
		expect(validateStructure({ parts: [] }, lines, 'x')).toMatch(/parts/);
		expect(validateStructure('nope', lines, 'x')).toMatch(/parts/);
	});

	it('refuses steps that wait on each other', () => {
		const loop = {
			parts: [
				{
					id: 'p',
					name: 'P',
					steps: [
						{ id: 'a', text: 'a', after: ['b'] },
						{ id: 'b', text: 'b' }
					]
				}
			]
		};
		expect(validateStructure(loop, lines, 'x')).toMatch(/loop: a → b → a|loop: b → a → b/);
	});
});

describe('dependencies', () => {
	it('expands part ids, defaults to the previous step, and honours "start right away"', () => {
		const s = validateStructure(lasagne, lines, 'x') as RecipeStructure;
		const deps = dependencies(s.parts);
		expect(deps.get('oven')).toEqual([]);
		expect(deps.get('lagen')).toEqual(['bolognese', 'bechamel']);
		expect(deps.get('bakken')).toEqual(['lagen', 'oven']);
		expect(deps.get('rusten')).toEqual(['bakken']);
		expect(deps.get('bolognese')).toEqual([]);
	});
});

describe('structureSource', () => {
	const base = [
		{ kind: 'item' as const, itemId: 1 },
		{ kind: 'recipe' as const, id: 7 }
	];
	it('changes with the lines or the method, not with whitespace', () => {
		const a = structureSource(base, 'Bak de kip.');
		expect(structureSource(base, '  Bak  de kip.\n')).toBe(a);
		expect(structureSource(base, 'Bak de vis.')).not.toBe(a);
		expect(structureSource([...base].reverse(), 'Bak de kip.')).not.toBe(a);
		expect(structureSource([base[0]], 'Bak de kip.')).not.toBe(a);
	});
});

describe('readStructure', () => {
	it('reads only the current version', () => {
		expect(readStructure(null)).toBeNull();
		expect(readStructure({ version: 99, parts: [] })).toBeNull();
		expect(readStructure({ version: 1, source: 'x', parts: [] })).not.toBeNull();
	});
});

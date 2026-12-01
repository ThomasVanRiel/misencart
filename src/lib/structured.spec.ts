import { describe, expect, it } from 'vitest';
import type { CookRecipe } from './cooking';
import type { Qty } from './quantity';
import type { RecipeStructure } from './structure';
import { ingredientGroups, structuredSections } from './structured';

const recipe = (
	id: number,
	name: string,
	lines: CookRecipe['lines'],
	instructions: string | null,
	structure: RecipeStructure | null = null
): CookRecipe => ({
	id,
	name,
	servings: 4,
	minutes: null,
	instructions,
	originalText: null,
	linked: false,
	lines,
	structure,
	structureStale: false
});
const item = (itemId: number, name: string, value: number, unit: string | null = null) => ({
	kind: 'item' as const,
	itemId,
	name,
	qty: [{ value, unit }] as Qty,
	optional: false
});
const step = (
	id: string,
	text: string,
	uses: { ref: string; prep?: string }[] = [],
	extra = {}
) => ({
	id,
	text,
	uses,
	minutes: null,
	handsOff: false,
	after: null,
	...extra
});

const bechamel = recipe(
	2,
	'Bechamel',
	[item(10, 'Boter', 50, 'g')],
	'Smelt de boter. Roer de bloem erdoor.'
);
const bolognese = recipe(3, 'Bolognese', [item(11, 'Uien', 2), item(12, 'Gehakt', 500, 'g')], 'x', {
	version: 1,
	source: 's',
	parts: [
		{
			id: 'saus',
			name: 'Saus',
			recipe: null,
			steps: [
				step('b1', 'Stoof de ui.', [{ ref: 'L1', prep: 'fijn gesneden' }]),
				step('b2', 'Laat pruttelen.', [{ ref: 'L2' }, { ref: 'L1' }], {
					minutes: 60,
					handsOff: true
				})
			]
		}
	]
});
const lasagne = recipe(
	1,
	'Lasagne',
	[
		{ kind: 'recipe', id: 3, name: 'Bolognese', multiplier: 2, optional: false, recipe: bolognese },
		{ kind: 'recipe', id: 2, name: 'Bechamel', multiplier: 1, optional: false, recipe: bechamel },
		item(13, 'Lasagnevellen', 1, 'pak'),
		item(14, 'Kaas', 150, 'g')
	],
	'written',
	{
		version: 1,
		source: 's',
		parts: [
			{ id: 'bolo', name: 'Bolognese', recipe: 'L1', steps: [] },
			{
				id: 'af',
				name: 'Afwerken',
				recipe: null,
				steps: [step('a1', 'Leg laagjes.', [{ ref: 'L1' }, { ref: 'L3' }, { ref: 'L2' }])]
			}
		]
	}
);

describe('structuredSections', () => {
	it('fills sub-recipe parts from their structure or written method, scaling amounts', () => {
		const sections = structuredSections(lasagne, 1.5);
		expect(sections.map((s) => [s.name, s.written])).toEqual([
			['Bolognese', false],
			['Afwerken', false],
			// the bechamel has no part of its own and no structure: its written method
			['Bechamel', true]
		]);
		const [b1, b2] = sections[0].steps;
		// 2 onions × bolognese ×2 × servings ×1.5
		expect(b1.uses).toEqual([
			{
				name: 'Uien',
				qty: [{ value: 6, unit: null }],
				prep: 'fijn gesneden',
				optional: false,
				recipe: false
			}
		]);
		// second mention: no amount
		expect(b2.uses.map((u) => [u.name, u.qty])).toEqual([
			['Gehakt', [{ value: 1500, unit: 'g' }]],
			['Uien', null]
		]);
		expect(b2).toMatchObject({ key: '3:b2', minutes: 60, handsOff: true });
		expect(sections[1].steps[0].uses.map((u) => [u.name, u.recipe])).toEqual([
			['Bolognese', true],
			['Lasagnevellen', false],
			['Bechamel', true]
		]);
		// written steps keep the written variant's keys
		expect(sections[2].steps.map((s) => s.key)).toEqual(['2.0', '2.1']);
	});

	it('skips refs that no longer exist (stale structure)', () => {
		const stale = { ...lasagne, lines: lasagne.lines.slice(0, 2), structureStale: true };
		const af = structuredSections(stale, 1).find((s) => s.name === 'Afwerken')!;
		expect(af.steps[0].uses.map((u) => u.name)).toEqual(['Bolognese', 'Bechamel']);
	});
});

describe('ingredientGroups', () => {
	it('groups lines by the first part that uses them, unused lines last', () => {
		const groups = ingredientGroups(lasagne);
		expect(groups.map((g) => [g.name, g.lines.map((l) => l.line.name)])).toEqual([
			['Bolognese', ['Bolognese']],
			['Afwerken', ['Lasagnevellen', 'Bechamel']],
			[null, ['Kaas']]
		]);
	});

	it('is one plain group without a structure', () => {
		const groups = ingredientGroups(bechamel);
		expect(groups).toHaveLength(1);
		expect(groups[0].lines[0]).toMatchObject({ index: 0, prep: null });
	});
});

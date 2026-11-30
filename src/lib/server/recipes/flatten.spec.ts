import { describe, expect, it } from 'vitest';
import {
	componentProblem,
	flattenRecipe,
	MAX_RECIPE_DEPTH,
	withAncestors,
	type RecipePart
} from './flatten';

const item = (
	itemId: number,
	value: number | null,
	optional = false,
	position = 0
): RecipePart => ({
	kind: 'item',
	itemId,
	qty: value === null ? [] : [{ value, unit: 'g' }],
	optional,
	position
});
const sub = (componentId: number, multiplier = 1, optional = false, position = 0): RecipePart => ({
	kind: 'recipe',
	componentId,
	multiplier,
	optional,
	position
});
const graph = (parts: Record<number, RecipePart[]>) => (id: number) => parts[id] ?? [];

// 1 lasagne = 2 bolognese + 3 bechamel + pasta sheets (10)
// 2 bolognese = minced meat (11), onion (12), tomato (13)
// 3 bechamel = butter (14), flour (15), milk (16)
const lasagne = graph({
	1: [sub(2, 1, false, 0), sub(3, 1, false, 1), item(10, 250, false, 2)],
	2: [item(11, 500), item(12, 100, false, 1), item(13, 400, false, 2)],
	3: [item(14, 50), item(15, 50, false, 1), item(16, 500, false, 2)]
});

describe('flattenRecipe', () => {
	it('expands sub-recipes in order', () => {
		expect(flattenRecipe(1, lasagne).map((l) => l.itemId)).toEqual([11, 12, 13, 14, 15, 16, 10]);
		expect(flattenRecipe(1, lasagne).map((l) => l.position)).toEqual([0, 1, 2, 3, 4, 5, 6]);
	});

	it('scales a sub-recipe by its factor, also nested', () => {
		const parts = graph({
			1: [sub(2, 0.5)],
			2: [sub(3, 2), item(20, 100, false, 1)],
			3: [item(21, 30)]
		});
		expect(flattenRecipe(1, parts)).toEqual([
			{ itemId: 21, qty: [{ value: 30, unit: 'g' }], optional: false, position: 0 },
			{ itemId: 20, qty: [{ value: 50, unit: 'g' }], optional: false, position: 1 }
		]);
	});

	it('merges a product that appears in several places', () => {
		const parts = graph({ 1: [item(12, 50), sub(2, 1, false, 1)], 2: [item(12, 100)] });
		expect(flattenRecipe(1, parts)).toEqual([
			{ itemId: 12, qty: [{ value: 150, unit: 'g' }], optional: false, position: 0 }
		]);
	});

	it('an optional sub-recipe makes its products optional, unless also needed elsewhere', () => {
		const parts = graph({
			1: [sub(2, 1, true), item(31, 1, false, 1)],
			2: [item(30, 10), item(31, 1, false, 1)]
		});
		expect(flattenRecipe(1, parts).map((l) => [l.itemId, l.optional])).toEqual([
			[30, true],
			[31, false]
		]);
	});

	it('survives a loop and stops at the depth limit', () => {
		expect(flattenRecipe(1, graph({ 1: [sub(2)], 2: [sub(1), item(5, 1)] }))).toEqual([
			{ itemId: 5, qty: [{ value: 1, unit: 'g' }], optional: false, position: 0 }
		]);
		const chain: Record<number, RecipePart[]> = {};
		for (let i = 1; i <= MAX_RECIPE_DEPTH + 3; i++) chain[i] = [sub(i + 1), item(100 + i, 1)];
		const ids = flattenRecipe(1, graph(chain)).map((l) => l.itemId);
		expect(ids).toContain(101);
		expect(ids).not.toContain(100 + MAX_RECIPE_DEPTH + 2);
	});

	it('an empty recipe has no lines', () => {
		expect(flattenRecipe(9, graph({}))).toEqual([]);
	});
});

describe('componentProblem', () => {
	const edges: Record<number, number[]> = { 1: [2, 3], 2: [4], 3: [], 4: [] };
	const of = (id: number) => edges[id] ?? [];

	it('accepts a tree', () => {
		expect(componentProblem(5, [1], of)).toBeNull();
		expect(componentProblem(undefined, [1, 2], of)).toBeNull();
	});

	it('refuses itself, directly or through another recipe', () => {
		expect(componentProblem(1, [1], of)).toBe('cycle');
		expect(componentProblem(4, [1], of)).toBe('cycle');
	});

	it('refuses nesting deeper than the limit', () => {
		const chain: Record<number, number[]> = {};
		for (let i = 1; i < 10; i++) chain[i] = [i + 1];
		expect(componentProblem(100, [1], (id) => chain[id] ?? [])).toBe('depth');
	});
});

describe('withAncestors', () => {
	it('finds every recipe that uses a changed one', () => {
		const edges = [
			{ recipeId: 1, componentId: 2 },
			{ recipeId: 2, componentId: 3 },
			{ recipeId: 4, componentId: 3 },
			{ recipeId: 5, componentId: 6 }
		];
		expect([...withAncestors([3], edges)].sort()).toEqual([1, 2, 3, 4]);
		expect([...withAncestors([6], edges)].sort()).toEqual([5, 6]);
	});
});

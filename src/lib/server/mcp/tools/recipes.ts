/** Recipe tools: browse, read, and import a pasted recipe (confirm first, then save). */
import { z } from 'zod';
import { MAX_NAME_LENGTH } from '../../../mutations';
import { parseQtyText } from '../../../parse';
import { MAX_INGREDIENTS, MAX_INSTRUCTIONS, parseRecipeInput } from '../../../recipes';
import { importRecipe, MAX_IMPORT_TEXT } from '../../import/import';
import { servingsFactor, stepSections, type CookRecipe } from '../../../cooking';
import { scaleQty } from '../../../quantity';
import { getCookRecipe } from '../../recipes/cook';
import { recipeHistory } from '../../recipes/history';
import { setRecipeStructure, structureStatus, structureStatuses } from '../../recipes/structure';
import { lineRef, STRUCTURE_LIMITS as SL } from '../../../structure';
import { getRecipe, listRecipes, saveRecipe } from '../../recipes/recipes';
import { republishIfShared } from '../../sharing/public';
import { amountText } from '../format';
import { F, RF, tool, ToolError } from '../tool';

const listRecipesTool = tool({
	name: 'list_recipes',
	scopes: RF,
	title: 'List recipes',
	description:
		"The family's recipes, most used first: id, name, number of ingredients, total time in minutes, the last day it was made, whether it is a shared recipe from another family (read-only), and `structure`: none, current or stale (see set_recipe_structure).",
	input: {},
	write: false,
	run(ctx) {
		const structured = structureStatuses(ctx.db);
		return {
			recipes: listRecipes(ctx.db).map((r) => ({
				recipe_id: r.id,
				name: r.name,
				ingredients: r.ingredientCount,
				minutes: r.minutes ?? undefined,
				shared_from_other_family: r.linked || undefined,
				last_planned: r.lastAddedAt ?? undefined,
				last_made: r.lastMade ?? undefined,
				structure: structured.get(r.id) ?? 'none'
			}))
		};
	}
});

interface RecipeLineOut {
	/** the recipe's own lines only: what set_recipe_structure refers to */
	ref?: string;
	product?: string;
	amount?: string | null;
	sub_recipe?: string;
	sub_recipe_id?: number;
	multiplier?: number;
	optional?: true;
	ingredients?: RecipeLineOut[];
}

/** Lines with amounts times `factor`; sub-recipes carry their own lines, scaled by their factor. */
function recipeLines(recipe: CookRecipe, factor: number, top = false): RecipeLineOut[] {
	return recipe.lines.map((l, i) =>
		l.kind === 'item'
			? {
					ref: top ? lineRef(i) : undefined,
					product: l.name,
					amount: amountText(scaleQty(l.qty, factor)),
					optional: l.optional || undefined
				}
			: {
					ref: top ? lineRef(i) : undefined,
					sub_recipe: l.name,
					sub_recipe_id: l.id,
					multiplier: l.multiplier,
					optional: l.optional || undefined,
					ingredients: l.recipe ? recipeLines(l.recipe, factor * l.multiplier) : undefined
				}
	);
}

const getRecipeTool = tool({
	name: 'get_recipe',
	scopes: RF,
	title: 'Get a recipe',
	description: [
		'One recipe: ingredients with amounts, servings, time and instructions. Sub-recipes (such as a sauce) come with their multiplier and their own ingredients.',
		'`steps` is the method split into numbered steps as the app shows them when cooking, sub-recipes first. Pass `servings` to get every amount for that many servings (the recipe itself is not changed).',
		'Each of the recipe\'s own lines has a `ref` ("L1"…), used by set_recipe_structure. `structure_status` is none, current or stale (the recipe changed since it was structured); pass include_structure to get the stored structure.',
		'`history` is what the week menu remembers: times made, the last day, the usual weekday (0 = Sunday) if there is a clear one, and the next day it is planned. `note_next_time` is the family\'s own "Volgende keer" note ("minder zout"): mention it when helping someone cook.'
	].join('\n\n'),
	input: {
		recipe_id: z.number().int().positive(),
		servings: z
			.number()
			.int()
			.min(1)
			.max(100)
			.optional()
			.describe(
				'Scale the amounts to this many servings; ignored when the recipe has no serving count'
			),
		include_original_text: z
			.boolean()
			.default(false)
			.describe('Also return the pasted original text, if kept'),
		include_structure: z
			.boolean()
			.default(false)
			.describe('Also return the stored structure (parts and steps), if any')
	},
	write: false,
	run(ctx, { recipe_id, servings, include_original_text, include_structure }) {
		const r = getCookRecipe(ctx.db, recipe_id);
		if (!r) throw new ToolError('recipe not found');
		const factor = servingsFactor(r.servings, servings ?? null);
		const h = recipeHistory(ctx.db, r.id, ctx.today());
		return {
			recipe_id: r.id,
			name: r.name,
			servings: r.servings,
			scaled_to_servings: factor !== 1 ? servings : undefined,
			minutes: r.minutes,
			shared_from_other_family: r.linked || undefined,
			ingredients: recipeLines(r, factor, true),
			instructions: r.instructions,
			steps: stepSections(r).map((s) => ({ recipe: s.name, steps: s.steps })),
			original_text: include_original_text ? r.originalText : undefined,
			history: {
				made: h.made,
				last_made: h.lastMade ?? undefined,
				usual_weekday: h.usualDay ?? undefined,
				next_planned: h.nextPlanned ?? undefined
			},
			note_next_time: h.note ? { text: h.note.text, by: h.note.by, at: h.note.at } : undefined,
			structure_status: r.structure ? (r.structureStale ? 'stale' : 'current') : 'none',
			structure: include_structure && r.structure ? r.structure.parts : undefined
		};
	}
});

const importRecipeTool = tool({
	name: 'import_recipe',
	scopes: F,
	title: 'Read a pasted recipe',
	description: [
		'Turn pasted recipe text (any language; English is translated) into the family\'s products, like "Recept plakken" in the app. Nothing is saved.',
		'Each line comes back as "known" (an existing product), "new" (would become a new product) or "choose" (pick one of the choices). Show the user the result, resolve the "choose" lines, then call save_recipe with the confirmed lines.'
	].join('\n\n'),
	input: { text: z.string().min(1).max(MAX_IMPORT_TEXT) },
	write: false,
	async run(ctx, { text }) {
		const view = await importRecipe(ctx.db, text, ctx.llm);
		if (!view.lines.length)
			throw new ToolError('no ingredients found: is there a list with amounts in the text?');
		return {
			name: view.name,
			instructions: view.instructions,
			lines: view.lines.map((l) => ({
				source: l.source,
				english: l.english,
				amount: amountText(l.qty),
				approximate: l.approximate || undefined,
				optional: l.optional || undefined,
				status: l.status,
				product: l.item?.name,
				product_id: l.item && 'id' in l.item ? l.item.id : undefined,
				choices: l.choices?.map((c) => ({
					product: c.name,
					product_id: 'id' in c ? c.id : undefined,
					new: !('id' in c) || undefined
				}))
			})),
			translated_by_ai: view.usedLlm || undefined,
			next: 'Confirm with the user, then call save_recipe with name, instructions, the original text and one ingredient per line (product or product_id, amount, optional, source, english).'
		};
	}
});

const saveRecipeTool = tool({
	name: 'save_recipe',
	scopes: F,
	title: 'Save a new recipe',
	description:
		"Save a new recipe, usually after import_recipe and the user's confirmation. Each ingredient is an existing product (product_id, or its exact name) or a new product name (Dutch). Pass source and english from import_recipe: the app then learns those names, so the next import matches by itself. Saving a recipe does not plan it or add anything to the list.",
	input: {
		name: z.string().min(1).max(MAX_NAME_LENGTH),
		servings: z.number().int().min(1).max(100).optional(),
		minutes: z.number().int().positive().max(10_080).optional().describe('Total time'),
		instructions: z.string().max(MAX_INSTRUCTIONS).optional(),
		original_text: z
			.string()
			.max(MAX_INSTRUCTIONS * 2)
			.optional(),
		ingredients: z
			.array(
				z.object({
					product_id: z.number().int().positive().optional(),
					product: z.string().min(1).max(MAX_NAME_LENGTH).optional(),
					amount: z.string().max(60).optional().describe('"2", "600 g", "1 blik"'),
					optional: z.boolean().default(false),
					source: z.string().max(300).optional().describe('The pasted line, from import_recipe'),
					english: z.string().max(MAX_NAME_LENGTH).optional().describe('From import_recipe')
				})
			)
			.min(1)
			.max(MAX_INGREDIENTS)
	},
	write: true,
	run(ctx, args) {
		const imports: { index: number; source: string; english: string }[] = [];
		const ingredients = args.ingredients.map((ing, index) => {
			const qty = parseQtyText(ing.amount ?? '');
			if (!qty) throw new ToolError(`can't read the amount "${ing.amount}"`);
			if (!ing.product_id && !ing.product)
				throw new ToolError('each ingredient needs product or product_id');
			if (ing.source && ing.english)
				imports.push({ index, source: ing.source, english: ing.english });
			return {
				item: ing.product_id ? { id: ing.product_id } : { name: ing.product! },
				qty,
				optional: ing.optional
			};
		});
		const input = parseRecipeInput({
			name: args.name,
			servings: args.servings ?? null,
			minutes: args.minutes ?? null,
			instructions: args.instructions ?? null,
			originalText: args.original_text ?? null,
			ingredients,
			imports
		});
		if (typeof input === 'string') throw new ToolError(input);
		const id = saveRecipe(ctx.db, ctx.actor, input);
		return {
			recipe_id: id,
			name: input.name,
			ingredients: ingredients.length,
			note: 'Saved, not planned. To put it on the menu, call add_meal with this recipe_id.'
		};
	}
});

const step = z.object({
	id: z.string().describe('Unique within the structure: letters, digits, - or _ ("b1")'),
	text: z
		.string()
		.max(SL.text)
		.describe("The step in the recipe's own language; may be tidied, never invented"),
	uses: z
		.array(
			z.object({
				ref: z.string().describe('A line ref from get_recipe ("L3"); a sub-recipe ref too'),
				prep: z
					.string()
					.max(SL.prep)
					.optional()
					.describe('How it is prepared, short, in the recipe\'s language: "fijn gesneden"')
			})
		)
		.max(SL.usesPerStep)
		.optional()
		.describe('The lines this step uses, in the order they are used'),
	minutes: z
		.number()
		.positive()
		.max(SL.minutes)
		.optional()
		.describe('How long the step takes; leave out when the text gives no clue'),
	hands_off: z
		.boolean()
		.optional()
		.describe('Waiting time (simmering, oven, resting, marinating): the cook is free meanwhile'),
	after: z
		.array(z.string())
		.optional()
		.describe(
			'Step or part ids that must be done first. Leave out = after the previous step of this part. [] = can start right away (preheat the oven).'
		)
});

const setRecipeStructureTool = tool({
	name: 'set_recipe_structure',
	scopes: F,
	title: 'Structure a recipe',
	description: [
		'Store a structured version of a recipe\'s method (shown in the app as "Gestructureerd", next to the method as written). Optional: recipes without a structure work as always. It never changes the ingredients, amounts or what goes on the list.',
		'First call get_recipe. Split the method into a few parts (for example "Saus", "Deeg", "Afwerken"); a sub-recipe line becomes a part of its own with `recipe` set to its ref and no steps (its own structure or method fills it). Every step lists the line refs it uses, with an optional short prep ("fijn gesneden"), minutes when known, hands_off for waiting, and `after` when it depends on something else than the previous step (so parts can run side by side: the app builds a timeline and "meanwhile" hints from this).',
		"Keep the recipe's language and wording; split long steps, don't invent ingredients or steps. Prefer few parts. Replaces an existing structure; pass structure: null to remove it. Not possible on a recipe shared by another family (read-only)."
	].join('\n\n'),
	input: {
		recipe_id: z.number().int().positive(),
		structure: z
			.object({
				parts: z
					.array(
						z.object({
							id: z.string().describe('Unique id: letters, digits, - or _ ("saus")'),
							name: z.string().max(SL.name).describe("Shown as the part's heading"),
							recipe: z
								.string()
								.optional()
								.describe('Ref of a sub-recipe line: this part is that sub-recipe'),
							steps: z.array(step).optional()
						})
					)
					.min(1)
					.max(SL.parts)
			})
			.nullable()
	},
	write: true,
	run(ctx, { recipe_id, structure }) {
		const saved = setRecipeStructure(
			ctx.db,
			ctx.actor,
			recipe_id,
			structure && {
				parts: structure.parts.map((p) => ({
					id: p.id,
					name: p.name,
					recipe: p.recipe ?? null,
					steps: (p.steps ?? []).map((s) => ({
						id: s.id,
						text: s.text,
						uses: s.uses ?? [],
						minutes: s.minutes ?? null,
						handsOff: s.hands_off ?? false,
						after: s.after ?? null
					}))
				}))
			}
		);
		// a shared recipe's structure is part of what other families see
		if (ctx.system) republishIfShared(ctx.system, ctx.db, ctx.actor, ctx.householdId, recipe_id);
		const r = getRecipe(ctx.db, recipe_id);
		return saved
			? {
					recipe_id,
					structure_status: r ? structureStatus(r) : 'current',
					parts: saved.parts.length,
					steps: saved.parts.reduce((n, p) => n + p.steps.length, 0),
					note: 'Saved. The family sees it under Bereiding → Gestructureerd.'
				}
			: { recipe_id, structure_status: 'none', note: 'Removed.' };
	}
});

export const recipeTools = [
	listRecipesTool,
	getRecipeTool,
	importRecipeTool,
	saveRecipeTool,
	setRecipeStructureTool
];

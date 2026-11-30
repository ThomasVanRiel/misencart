/** Recipe tools: browse, read, and import a pasted recipe (confirm first, then save). */
import { z } from 'zod';
import { MAX_NAME_LENGTH } from '../../../mutations';
import { parseQtyText } from '../../../parse';
import { MAX_INGREDIENTS, MAX_INSTRUCTIONS, parseRecipeInput } from '../../../recipes';
import { importRecipe, MAX_IMPORT_TEXT } from '../../import/import';
import { getRecipe, listRecipes, saveRecipe } from '../../recipes/recipes';
import { amountText } from '../format';
import { F, RF, tool, ToolError } from '../tool';

const listRecipesTool = tool({
	name: 'list_recipes',
	scopes: RF,
	title: 'List recipes',
	description:
		"The family's recipes, most used first: id, name, number of ingredients, total time in minutes, and whether it is a shared recipe from another family (read-only).",
	input: {},
	write: false,
	run(ctx) {
		return {
			recipes: listRecipes(ctx.db).map((r) => ({
				recipe_id: r.id,
				name: r.name,
				ingredients: r.ingredientCount,
				minutes: r.minutes ?? undefined,
				shared_from_other_family: r.linked || undefined,
				last_planned: r.lastAddedAt ?? undefined
			}))
		};
	}
});

const getRecipeTool = tool({
	name: 'get_recipe',
	scopes: RF,
	title: 'Get a recipe',
	description:
		'One recipe: ingredients with amounts (and sub-recipes such as a sauce, with a multiplier), servings, time and instructions.',
	input: {
		recipe_id: z.number().int().positive(),
		include_original_text: z
			.boolean()
			.default(false)
			.describe('Also return the pasted original text, if kept')
	},
	write: false,
	run(ctx, { recipe_id, include_original_text }) {
		const r = getRecipe(ctx.db, recipe_id);
		if (!r) throw new ToolError('recipe not found');
		const lines = [
			...r.ingredients.map((i) => ({
				position: i.position,
				product: i.name,
				amount: amountText(i.qty),
				optional: i.optional || undefined
			})),
			...r.components.map((c) => ({
				position: c.position,
				sub_recipe: c.name,
				sub_recipe_id: c.recipeId,
				multiplier: c.multiplier,
				optional: c.optional || undefined
			}))
		].sort((a, b) => a.position - b.position);
		return {
			recipe_id: r.id,
			name: r.name,
			servings: r.servings,
			minutes: r.minutes,
			shared_from_other_family: r.linkedPublicId !== null || undefined,
			ingredients: lines.map((l) => ({ ...l, position: undefined })),
			instructions: r.instructions,
			original_text: include_original_text ? r.originalText : undefined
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

export const recipeTools = [listRecipesTool, getRecipeTool, importRecipeTool, saveRecipeTool];

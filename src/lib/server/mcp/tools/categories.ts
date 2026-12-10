/**
 * Categories: an assistant can sort the whole catalogue in one go. A family member's own pick
 * is theirs: the assistant only changes it with `override_family`, after asking in the chat.
 */
import { and, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { MAX_CATEGORY_NAME_LENGTH } from '../../../mutations';
import { createIndex } from '../../../search';
import {
	categoryPickers,
	createCategory,
	findCategory,
	itemCategories,
	listCategories,
	setItemCategory
} from '../../categories/categories';
import { listEntries } from '../../db/schema';
import { getCatalog } from '../../list/queries';
import { F, mutate, R, requestId, tool, ToolError } from '../tool';

const SET_BY = { user: 'family', agent: 'assistant' } as const;
const categoryName = z.string().min(1).max(MAX_CATEGORY_NAME_LENGTH);

const getCategories = tool({
	name: 'get_categories',
	scopes: R,
	title: 'Get product categories',
	description:
		'The family\'s product categories (a small label per product on the shopping list, e.g. "Zuivel", "Bakspullen") and which product is in which. set_by: "family" = a family member picked it (only change it after asking, see set_categories), "assistant" = picked by an assistant, "name" = guessed from the product name, null = no category.',
	input: {
		scope: z
			.enum(['list', 'all'])
			.default('list')
			.describe('"list" = products on the shopping lists now; "all" = every product the family has')
	},
	write: false,
	run(ctx, { scope }) {
		const cats = listCategories(ctx.db);
		const names = new Map(cats.map((c) => [c.id, c.name]));
		const of = itemCategories(ctx.db);
		let products = getCatalog(ctx.db);
		if (scope === 'list') {
			const onList = new Set(
				ctx.db
					.select({ itemId: listEntries.itemId })
					.from(listEntries)
					.where(and(inArray(listEntries.status, ['open', 'not_bought'])))
					.all()
					.map((r) => r.itemId)
			);
			products = products.filter((p) => onList.has(p.id));
		}
		const count = new Map<number, number>();
		for (const c of of.values())
			if (c.categoryId !== null) count.set(c.categoryId, (count.get(c.categoryId) ?? 0) + 1);
		return {
			categories: cats.map((c) => ({ name: c.name, products: count.get(c.id) ?? 0 })),
			products: products.map((p) => {
				const c = of.get(p.id);
				const category = c?.categoryId ? (names.get(c.categoryId) ?? null) : null;
				return {
					name: p.name,
					category,
					set_by: c?.source ? SET_BY[c.source] : category ? 'name' : null
				};
			})
		};
	}
});

const setCategories = tool({
	name: 'set_categories',
	scopes: F,
	title: 'Put products in categories',
	description:
		'Put products in categories (category null = no category). Products by exact name or other name, as in get_categories; categories by name. A category that doesn\'t exist yet must be listed in new_categories. A product a family member put in a category themselves is not changed: it comes back under "family_choices". Tell the person, and only if they confirm in this conversation call again with override_family: true for those products.',
	input: {
		assign: z
			.array(z.object({ product: z.string().min(1).max(80), category: categoryName.nullable() }))
			.min(1)
			.max(300),
		new_categories: z
			.array(categoryName)
			.max(20)
			.default([])
			.describe('Categories to create first, e.g. ["Kruiden"]. Only when no existing one fits.'),
		override_family: z
			.boolean()
			.default(false)
			.describe(
				"Also change products a family member categorised themselves. Only after a family member confirmed it in this conversation; it then counts as the family's own choice."
			)
	},
	write: true,
	run(ctx, { assign, new_categories, override_family }) {
		const index = createIndex(getCatalog(ctx.db));
		return ctx.db.transaction((tx) => {
			const created: string[] = [];
			for (const name of new_categories) {
				if (findCategory(tx, name)) continue;
				createCategory(tx, ctx.actor, name);
				created.push(findCategory(tx, name)!.name);
			}
			const result = {
				created_categories: created.length ? created : undefined,
				set: [] as string[],
				unchanged: [] as string[],
				family_choices: [] as {
					product: string;
					family_category: string | null;
					picked_by?: string;
					suggested: string | null;
				}[],
				errors: [] as { product: string; error: string }[]
			};
			const conflicts: { itemId: number; product: string; suggested: string | null }[] = [];
			for (const a of assign) {
				const product = index.exact(a.product);
				if (!product) {
					result.errors.push({ product: a.product, error: 'no product with this name' });
					continue;
				}
				const category = a.category === null ? null : findCategory(tx, a.category);
				if (category === undefined) {
					result.errors.push({
						product: product.name,
						error: `no category "${a.category}": use an existing one or add it to new_categories`
					});
					continue;
				}
				const outcome = setItemCategory(
					tx,
					ctx.actor,
					product.id,
					category?.id ?? null,
					'agent',
					override_family
				);
				if (outcome === 'conflict')
					conflicts.push({
						itemId: product.id,
						product: product.name,
						suggested: category?.name ?? null
					});
				else result[outcome].push(product.name);
			}
			if (conflicts.length) {
				const pickers = categoryPickers(
					tx,
					conflicts.map((c) => c.itemId)
				);
				const current = itemCategories(tx);
				const names = new Map(listCategories(tx).map((c) => [c.id, c.name]));
				for (const c of conflicts) {
					const id = current.get(c.itemId)?.categoryId;
					result.family_choices.push({
						product: c.product,
						family_category: id ? (names.get(id) ?? null) : null,
						picked_by: pickers.get(c.itemId),
						suggested: c.suggested
					});
				}
			}
			return {
				...result,
				family_choices: result.family_choices.length ? result.family_choices : undefined,
				errors: result.errors.length ? result.errors : undefined,
				note: result.family_choices.length
					? 'Not changed: a family member chose these. Ask before using override_family.'
					: undefined
			};
		});
	}
});

const editCategories = tool({
	name: 'edit_categories',
	scopes: F,
	title: 'Rename or remove categories',
	description:
		"Rename or remove the family's categories. Removing one sends its products back to a category guessed from their name (or none). Ask before removing a category the family uses.",
	input: {
		rename: z
			.array(z.object({ category: categoryName, to: categoryName }))
			.max(20)
			.default([]),
		remove: z.array(categoryName).max(20).default([]),
		request_id: requestId
	},
	write: true,
	run(ctx, { rename, remove, request_id }) {
		if (!rename.length && !remove.length) throw new ToolError('nothing to change');
		const find = (name: string) => {
			const c = findCategory(ctx.db, name);
			if (!c) throw new ToolError(`no category "${name}"`);
			return c;
		};
		const renamed = rename.map((r, i) => {
			const c = find(r.category);
			mutate(
				ctx,
				{ type: 'rename_category', categoryId: c.id, name: r.to },
				request_id && `${request_id}:rename:${i}`
			);
			return { from: c.name, to: findCategory(ctx.db, r.to)?.name ?? r.to };
		});
		const removed = remove.map((name, i) => {
			const c = find(name);
			mutate(
				ctx,
				{ type: 'remove_category', categoryId: c.id },
				request_id && `${request_id}:remove:${i}`
			);
			return c.name;
		});
		return {
			renamed: renamed.length ? renamed : undefined,
			removed: removed.length ? removed : undefined,
			categories: listCategories(ctx.db).map((c) => c.name)
		};
	}
});

export const categoryTools = [getCategories, setCategories, editCategories];

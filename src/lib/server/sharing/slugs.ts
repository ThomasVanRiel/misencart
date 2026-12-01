/**
 * Shared recipes' URLs: /public/<slug>, the recipe name in kebab case ("Pasta pesto" →
 * pasta-pesto). Every slug a recipe ever had stays its own (`public_recipe_slugs`), so links keep
 * working after a rename and never start pointing at another family's recipe. On a clash: the
 * author's name ("lasagne-lies"), then a number ("lasagne-2").
 */
import { eq, isNull } from 'drizzle-orm';
import { slugify } from '../../normalize';
import type { SystemDb } from '../system/households';
import { publicRecipeSlugs, publicRecipes } from '../system/schema';

type SystemTx = Parameters<Parameters<SystemDb['transaction']>[0]>[0];

/** The slug a name asks for. Never all digits: those are the old /public/<id> links. */
export function recipeSlug(name: string): string {
	const base = slugify(name, 'recept', 60);
	return /^\d+$/.test(base) ? `recept-${base}` : base;
}

/** The slugs to try for a recipe, in order (the numbered ones go on forever). */
export function* slugCandidates(name: string, author: string | null): Generator<string> {
	const base = recipeSlug(name);
	yield base;
	const by = author ? slugify(author, '', 30) : '';
	if (by) yield `${base}-${by}`;
	for (let i = 2; ; i++) yield `${base}-${i}`;
}

/**
 * Give a shared recipe the slug for its (current) name and author, keeping the one it has when
 * that still fits the name. Returns the slug.
 */
export function assignSlug(
	tx: SystemTx | SystemDb,
	publicId: number,
	name: string,
	author: string | null
): string {
	const current = tx
		.select({ slug: publicRecipes.slug })
		.from(publicRecipes)
		.where(eq(publicRecipes.id, publicId))
		.get()?.slug;
	const owner = (slug: string) =>
		tx
			.select({ id: publicRecipeSlugs.publicRecipeId })
			.from(publicRecipeSlugs)
			.where(eq(publicRecipeSlugs.slug, slug))
			.get()?.id;
	// still made from this name (a rename elsewhere in the recipe keeps its link)
	if (current && isSlugOfName(current, name, author)) return current;
	let slug = '';
	for (const candidate of slugCandidates(name, author)) {
		const taken = owner(candidate);
		if (taken === undefined || taken === publicId) {
			slug = candidate;
			break;
		}
	}
	if (owner(slug) === undefined)
		tx.insert(publicRecipeSlugs).values({ slug, publicRecipeId: publicId }).run();
	tx.update(publicRecipes).set({ slug }).where(eq(publicRecipes.id, publicId)).run();
	return slug;
}

/** Was `slug` made from this name (base, base-author or base-<n>)? */
function isSlugOfName(slug: string, name: string, author: string | null): boolean {
	const base = recipeSlug(name);
	if (slug === base) return true;
	if (!slug.startsWith(`${base}-`)) return false;
	const rest = slug.slice(base.length + 1);
	const by = author ? slugify(author, '', 30) : '';
	return /^\d+$/.test(rest) || (!!by && rest === by);
}

/** Slugs for shared recipes from before slugs existed (run at start). */
export function backfillSlugs(system: SystemDb): void {
	const missing = system
		.select({ id: publicRecipes.id, name: publicRecipes.name, author: publicRecipes.author })
		.from(publicRecipes)
		.where(isNull(publicRecipes.slug))
		.orderBy(publicRecipes.id)
		.all();
	if (!missing.length) return;
	system.transaction((tx) => {
		for (const r of missing) assignSlug(tx, r.id, r.name, r.author);
	});
}

/** What /public/<param> shows: the recipe id and its current slug, or null. */
export function findBySlug(
	system: SystemDb,
	param: string
): { id: number; slug: string | null } | null {
	if (/^\d+$/.test(param)) {
		const row = system
			.select({ id: publicRecipes.id, slug: publicRecipes.slug })
			.from(publicRecipes)
			.where(eq(publicRecipes.id, Number(param)))
			.get();
		return row ?? null;
	}
	const row = system
		.select({ id: publicRecipes.id, slug: publicRecipes.slug })
		.from(publicRecipeSlugs)
		.innerJoin(publicRecipes, eq(publicRecipes.id, publicRecipeSlugs.publicRecipeId))
		.where(eq(publicRecipeSlugs.slug, param.toLowerCase()))
		.get();
	return row ?? null;
}

/** Every shared recipe's current slug, for links to sub-recipes. */
export function slugsById(system: SystemDb): Map<number, string> {
	return new Map(
		system
			.select({ id: publicRecipes.id, slug: publicRecipes.slug })
			.from(publicRecipes)
			.all()
			.map((r) => [r.id, r.slug ?? String(r.id)])
	);
}

import { redirect } from '@sveltejs/kit';
import { getSystem } from '#lib/server/db/index.ts';
import { getPublic, getPublicCook } from '#lib/server/sharing/public.ts';
import { findBySlug, slugsById } from '#lib/server/sharing/slugs.ts';
import { recipes } from '#lib/server/db/schema.ts';
import { and, eq, isNull } from 'drizzle-orm';
import type { CookRecipe } from '#lib/cooking.ts';
import type { PageServerLoad } from './$types';

/**
 * One shared recipe, readable without signing in (/public, /gedeeld or /partage). Old links
 * (/public/<id>, or a slug from before a rename) redirect to the current slug: permanently for
 * ids, temporarily for slugs, since a rename back would otherwise loop in the browser's cache.
 * One that is no longer shared (or never was) goes back to the list, which says so: going back
 * to it after stopping sharing, or an old link, doesn't end on an error page.
 */
export const load: PageServerLoad = ({ params, locals, url }) => {
	// keep the visitor's word for /public (/gedeeld, /partage)
	const prefix = url.pathname.split('/')[1];
	const found = findBySlug(getSystem(), params.slug);
	const recipe = found && getPublic(getSystem(), found.id);
	if (!recipe) redirect(307, `/${prefix}?missing=1`);
	const id = recipe.id;
	if (recipe.slug !== params.slug) {
		const numeric = /^\d+$/.test(params.slug);
		redirect(numeric ? 301 : 307, `/${prefix}/${recipe.slug}${url.search}`);
	}
	const { session, household, db } = locals;
	const signedIn = !!(session?.memberId && household && db);
	// already in this family's recipes (their own, or linked earlier)?
	let mine: number | null = null;
	// shared by this family: it can stop sharing it from here (only they learn it's theirs)
	const own = signedIn && recipe.householdId === household?.id;
	if (signedIn && household && db) {
		if (own) mine = recipe.sourceRecipeId;
		else
			mine =
				db
					.select({ id: recipes.id })
					.from(recipes)
					.where(and(eq(recipes.linkedPublicId, id), isNull(recipes.archivedAt)))
					.get()?.id ?? null;
	}
	// which family shared it, and their recipe id, stay on the server
	const shown = {
		id: recipe.id,
		slug: recipe.slug,
		name: recipe.name,
		author: recipe.author,
		servings: recipe.servings,
		minutes: recipe.minutes,
		icon: recipe.icon,
		instructions: recipe.instructions,
		ingredients: recipe.ingredients,
		lines: recipe.lines
	};
	// for the viewer: sub-recipes expanded
	const cook = getPublicCook(getSystem(), id)!;
	// links to sub-recipes (at any depth), by their shared id
	const all = slugsById(getSystem());
	const slugs = new Map<number, string>();
	const walk = (c: CookRecipe | null) => {
		for (const l of c?.lines ?? []) {
			if (l.kind !== 'recipe') continue;
			slugs.set(l.id, all.get(l.id) ?? String(l.id));
			walk(l.recipe);
		}
	};
	walk(cook);
	return { recipe: shown, cook, signedIn, mine, own, slugs };
};

import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RecipeInput } from '../../recipes';
import { migrateDb, openDb, type Db } from '../db/client';
import { seed } from '../db/seed';
import { saveRecipe } from '../recipes/recipes';
import { openSystemDb, type SystemDb } from '../system/households';
import { households, publicRecipeSlugs, publicRecipes } from '../system/schema';
import { getPublic, publishRecipe, shareState, unpublishRecipe } from './public';
import { backfillSlugs, findBySlug, recipeSlug, slugCandidates } from './slugs';

const actor = { memberId: null };
let system: SystemDb;

function family(name: string): [Db, number] {
	const db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	const id = system
		.insert(households)
		.values({ name, normalizedName: name, slug: name, file: `${name}.db` })
		.returning()
		.get().id;
	return [db, id];
}

const recipe = (name: string): RecipeInput => ({
	name,
	servings: 4,
	minutes: null,
	instructions: null,
	ingredients: [{ item: { name: 'Uien' }, qty: [], optional: false }]
});

let a: Db, aId: number, b: Db, bId: number, c: Db, cId: number;
beforeEach(() => {
	system = openSystemDb(':memory:');
	[a, aId] = family('peeters');
	[b, bId] = family('janssens');
	[c, cId] = family('maes');
});

const share = (db: Db, hh: number, id: number, author: string | null) => {
	publishRecipe(system, db, actor, hh, id, author);
	return shareState(system, hh, id)!;
};

describe('recipeSlug', () => {
	it('is the name in kebab case, without accents or symbols', () => {
		expect(recipeSlug('Pasta pesto')).toBe('pasta-pesto');
		expect(recipeSlug('  Crème brûlée & fruit! ')).toBe('creme-brulee-fruit');
		expect(recipeSlug("Mama's stoofvlees (Vlaams)")).toBe('mama-s-stoofvlees-vlaams');
	});
	it('never looks like an old numeric link, and is never empty', () => {
		expect(recipeSlug('1234')).toBe('recept-1234');
		expect(recipeSlug('🍝')).toBe('recept');
	});
	it('is at most 60 characters, without a dangling dash', () => {
		const slug = recipeSlug('a'.repeat(59) + ' b c');
		expect(slug.length).toBeLessThanOrEqual(60);
		expect(slug.endsWith('-')).toBe(false);
	});
	it('tries the author, then numbers', () => {
		const gen = slugCandidates('Lasagne', 'Tom');
		expect([gen.next().value, gen.next().value, gen.next().value]).toEqual([
			'lasagne',
			'lasagne-tom',
			'lasagne-2'
		]);
	});
});

describe('assigning', () => {
	it('settles a clash with the author name, then a number', () => {
		expect(share(a, aId, saveRecipe(a, actor, recipe('Lasagne')), 'Lies').slug).toBe('lasagne');
		expect(share(b, bId, saveRecipe(b, actor, recipe('Lasagne')), 'Tom').slug).toBe('lasagne-tom');
		expect(share(c, cId, saveRecipe(c, actor, recipe('Lasagne')), 'Tom').slug).toBe('lasagne-2');
	});

	it('keeps the slug when the recipe is shared again, by a new author or after a break', () => {
		const id = saveRecipe(a, actor, recipe('Soep'));
		expect(share(a, aId, id, 'Lies').slug).toBe('soep');
		expect(share(a, aId, id, 'Tom').slug).toBe('soep');
		unpublishRecipe(system, a, actor, aId, id);
		expect(share(a, aId, id, null).slug).toBe('soep');
	});

	it('follows a rename; the old slug still finds the recipe', () => {
		const id = saveRecipe(a, actor, recipe('Soep'));
		const { publicId } = share(a, aId, id, null);
		saveRecipe(a, actor, { ...recipe('Tomatensoep'), id });
		expect(share(a, aId, id, null).slug).toBe('tomatensoep');
		expect(findBySlug(system, 'soep')).toEqual({ id: publicId, slug: 'tomatensoep' });
		// renamed back: its old slug is still its own
		saveRecipe(a, actor, { ...recipe('Soep'), id });
		expect(share(a, aId, id, null).slug).toBe('soep');
	});

	it('never hands a slug to another recipe, even once the first is no longer shared', () => {
		const first = saveRecipe(a, actor, recipe('Stoofvlees'));
		share(a, aId, first, 'Lies');
		unpublishRecipe(system, a, actor, aId, first);
		const other = saveRecipe(b, actor, recipe('Stoofvlees'));
		expect(share(b, bId, other, null).slug).toBe('stoofvlees-2');
		expect(getPublic(system, findBySlug(system, 'stoofvlees')!.id)).toBeNull();
	});

	it('keeps a numbered slug while the name fits', () => {
		share(a, aId, saveRecipe(a, actor, recipe('Wok')), null);
		const id = saveRecipe(b, actor, recipe('Wok'));
		expect(share(b, bId, id, null).slug).toBe('wok-2');
		expect(share(b, bId, id, 'Tom').slug).toBe('wok-2');
	});
});

describe('finding', () => {
	it('finds by slug (any case) and by the old numeric id', () => {
		const { publicId } = share(a, aId, saveRecipe(a, actor, recipe('Pasta pesto')), null);
		expect(findBySlug(system, 'Pasta-Pesto')).toEqual({ id: publicId, slug: 'pasta-pesto' });
		expect(findBySlug(system, String(publicId))).toEqual({ id: publicId, slug: 'pasta-pesto' });
		expect(findBySlug(system, 'nope')).toBeNull();
		expect(findBySlug(system, '999')).toBeNull();
	});

	it('backfills recipes shared before slugs existed, oldest first', () => {
		const one = share(a, aId, saveRecipe(a, actor, recipe('Curry')), null).publicId;
		const two = share(b, bId, saveRecipe(b, actor, recipe('Curry')), 'An').publicId;
		system.update(publicRecipes).set({ slug: null }).run();
		system.delete(publicRecipeSlugs).run();
		backfillSlugs(system);
		const slug = (id: number) =>
			system.select().from(publicRecipes).where(eq(publicRecipes.id, id)).get()!.slug;
		expect([slug(one), slug(two)]).toEqual(['curry', 'curry-an']);
	});
});

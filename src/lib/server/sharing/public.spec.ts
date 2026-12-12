import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RecipeInput } from '../../recipes';
import { migrateDb, openDb, type Db } from '../db/client';
import { events, items, lists, recipes } from '../db/schema';
import { seed } from '../db/seed';
import { applyMutation } from '../list/mutations';
import { mergeItems } from '../products/products';
import { getCheckView } from '../recipes/check';
import { getCookRecipe } from '../recipes/cook';
import { archiveRecipe, getRecipe, listRecipes, saveRecipe } from '../recipes/recipes';
import { setRecipeStructure } from '../recipes/structure';
import { openSystemDb, setHouseholdDisabled, type SystemDb } from '../system/households';
import { households } from '../system/schema';
import {
	filterPublic,
	getPublic,
	getPublicCook,
	linkPublic,
	listPublic,
	listSharedForAdmin,
	logAdminRemoval,
	removeSharedByAdmin,
	publicAuthors,
	publishRecipe,
	republishIfShared,
	shareState,
	syncLinked,
	unlinkRecipe,
	unpublishRecipe
} from './public';

const actor = { memberId: null };
let system: SystemDb;
let a: Db; // the author family
let b: Db; // a family that links
let aId: number;
let bId: number;
let clock = Date.parse('2026-11-30T10:00:00Z');
const tick = () => new Date((clock += 60_000));

function family(name: string): [Db, number] {
	const db = openDb(':memory:');
	migrateDb(db);
	seed(db, 'nl');
	const id = system
		.insert(households)
		.values({ name, normalizedName: name.toLowerCase(), slug: name, file: `${name}.db` })
		.returning()
		.get().id;
	return [db, id];
}

const bolognese: RecipeInput = {
	name: 'Bolognese',
	servings: 4,
	minutes: 60,
	instructions: 'Laten sudderen.',
	ingredients: [
		{ item: { name: 'Gehakt' }, qty: [{ value: 500, unit: 'g' }], optional: false },
		{ item: { name: 'Uien' }, qty: [{ value: 2, unit: null }], optional: false }
	]
};
const lasagne = (bolo: number): RecipeInput => ({
	name: 'Lasagne',
	servings: 4,
	minutes: 90,
	instructions: null,
	ingredients: [
		{ recipe: { id: bolo }, multiplier: 1, optional: false },
		{ item: { name: 'Lasagnevellen' }, qty: [{ value: 250, unit: 'g' }], optional: false }
	]
});

const publish = (id: number, author: string | null = 'Lies') =>
	publishRecipe(system, a, actor, aId, id, author, tick());

beforeEach(() => {
	system = openSystemDb(':memory:');
	[a, aId] = family('peeters');
	[b, bId] = family('janssens');
});

describe('publishing', () => {
	it('shares a recipe by product names, with its sub-recipes', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const las = saveRecipe(a, actor, lasagne(bolo));
		const publicId = publish(las);

		const detail = getPublic(system, publicId)!;
		expect(detail).toMatchObject({ name: 'Lasagne', author: 'Lies', minutes: 90, servings: 4 });
		expect(detail.lines.map((l) => [l.kind, l.name])).toEqual([
			['recipe', 'Bolognese'],
			['item', 'Lasagnevellen']
		]);
		expect(detail.ingredients).toEqual(['Gehakt', 'Uien', 'Lasagnevellen']);
		// the sub-recipe is shared too
		expect(shareState(system, aId, bolo)?.author).toBe('Lies');
		expect(listPublic(system).map((r) => r.name)).toEqual(['Bolognese', 'Lasagne']);
		expect(a.select().from(events).where(eq(events.type, 'recipe_published')).all()).toHaveLength(
			1
		);
	});

	it('shows a shared recipe in the viewer with its sub-recipes expanded', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const las = saveRecipe(a, actor, lasagne(bolo));
		const publicId = publish(las);
		const boloPublic = shareState(system, aId, bolo)!.publicId;

		const cook = getPublicCook(system, publicId)!;
		expect(cook).toMatchObject({ id: publicId, name: 'Lasagne', servings: 4, minutes: 90 });
		const [sub, sheets] = cook.lines;
		expect(sub).toMatchObject({ kind: 'recipe', id: boloPublic, name: 'Bolognese', multiplier: 1 });
		expect(sub.kind === 'recipe' && sub.recipe?.instructions).toBe('Laten sudderen.');
		expect(
			sub.kind === 'recipe' && sub.recipe?.lines.map((l) => (l.kind === 'item' ? l.name : ''))
		).toEqual(['Gehakt', 'Uien']);
		expect(sheets).toMatchObject({ kind: 'item', name: 'Lasagnevellen' });
		// unshared: gone
		unpublishRecipe(system, a, actor, aId, las);
		expect(getPublicCook(system, publicId)).toBeNull();
	});

	it('shares a sub-recipe that was archived but is still used', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const las = saveRecipe(a, actor, lasagne(bolo));
		archiveRecipe(a, actor, bolo);
		expect(getPublic(system, publish(las))!.ingredients).toEqual([
			'Gehakt',
			'Uien',
			'Lasagnevellen'
		]);
	});

	it('publishing again updates the same shared recipe', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const first = publish(bolo);
		saveRecipe(a, actor, { ...bolognese, id: bolo, name: 'Spaghetti bolognese' });
		republishIfShared(system, a, actor, aId, bolo);
		expect(listPublic(system).map((r) => [r.id, r.name, r.author])).toEqual([
			[first, 'Spaghetti bolognese', 'Lies']
		]);
	});

	it('republishIfShared leaves unshared recipes alone', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		republishIfShared(system, a, actor, aId, bolo);
		expect(listPublic(system)).toEqual([]);
	});

	it('unpublishing hides it; a disabled family hides all its recipes', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const id = publish(bolo);
		unpublishRecipe(system, a, actor, aId, bolo);
		expect(getPublic(system, id)).toBeNull();
		expect(shareState(system, aId, bolo)).toBeNull();

		publish(bolo);
		setHouseholdDisabled(system, aId, true);
		expect(listPublic(system)).toEqual([]);
	});
});

describe('admin removal', () => {
	it('lists shared recipes with their family, also of a disabled family', () => {
		publish(saveRecipe(a, actor, bolognese));
		setHouseholdDisabled(system, aId, true);
		expect(listSharedForAdmin(system).map((r) => [r.name, r.author, r.family])).toEqual([
			['Bolognese', 'Lies', 'peeters']
		]);
	});

	it('takes it off the server like unsharing: linked copies become their own', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const publicId = publish(bolo);
		const linked = linkPublic(system, b, actor, bId, publicId);

		expect(removeSharedByAdmin(system, publicId, tick())).toEqual({
			householdId: aId,
			recipeId: bolo
		});
		expect(removeSharedByAdmin(system, publicId, tick())).toBeNull();
		logAdminRemoval(a, bolo);

		expect(listSharedForAdmin(system)).toEqual([]);
		expect(getPublic(system, publicId)).toBeNull();
		expect(shareState(system, aId, bolo)).toBeNull();
		// saving the author's recipe does not bring it back
		republishIfShared(system, a, actor, aId, bolo);
		expect(listPublic(system)).toEqual([]);
		expect(syncLinked(system, b, bId)).toBe(1);
		expect(getRecipe(b, linked)!.linkedPublicId).toBeNull();
		expect(
			a.select().from(events).where(eq(events.type, 'recipe_unpublished')).get()?.payload
		).toEqual({ recipeId: bolo, reason: 'admin' });
		expect(removeSharedByAdmin(system, 999)).toBeNull();
	});
});

describe('filters', () => {
	const list = [
		{
			name: 'Lasagne',
			author: 'Lies',
			minutes: 90,
			ingredients: ['Gehakt', 'Lasagnevellen'],
			components: ['Bolognese']
		},
		{
			name: 'Wokgroenten',
			author: 'Tom',
			minutes: 20,
			ingredients: ['Paprika', 'Sojasaus'],
			components: []
		},
		{ name: 'Soep', author: null, minutes: null, ingredients: ['Wortelen', 'Uien'], components: [] }
	].map((r, i) => ({ ...r, id: i + 1, slug: '', servings: 4, icon: null, updatedAt: '' }));
	const names = (f: Parameters<typeof filterPublic>[1]) => filterPublic(list, f).map((r) => r.name);

	it('filters on name (also sub-recipe names), author, product and time', () => {
		expect(names({})).toEqual(['Lasagne', 'Wokgroenten', 'Soep']);
		expect(names({ q: 'bolo' })).toEqual(['Lasagne']);
		expect(names({ author: 'lies' })).toEqual(['Lasagne']);
		expect(names({ ingredient: 'ui' })).toEqual(['Soep']);
		expect(names({ ingredient: 'gehakt' })).toEqual(['Lasagne']);
		expect(names({ maxMinutes: 30 })).toEqual(['Wokgroenten']);
		expect(names({ maxMinutes: 30, author: 'Lies' })).toEqual([]);
	});

	it('lists authors once each', () => {
		expect(publicAuthors([...list, { ...list[0], author: 'lies' }])).toEqual(['Lies', 'Tom']);
	});
});

describe('linking', () => {
	it('links a shared recipe as a read-only recipe matched to the family products', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const id = linkPublic(system, b, actor, bId, publish(saveRecipe(a, actor, lasagne(bolo))));

		const r = getRecipe(b, id)!;
		expect(r.linkedPublicId).not.toBeNull();
		expect(r.components.map((c) => c.name)).toEqual(['Bolognese']);
		expect(listRecipes(b).map((s) => [s.name, s.linked])).toEqual([
			['Bolognese', true],
			['Lasagne', true]
		]);
		// products are the family's own (Uien was already there from earlier use)
		expect(b.select().from(items).where(eq(items.name, 'Gehakt')).all()).toHaveLength(1);
		expect(() => saveRecipe(b, actor, { ...bolognese, id })).toThrow(/linked/);

		// and it can be planned and checked like any recipe
		const weekly = b.select().from(lists).where(eq(lists.kind, 'weekly')).get()!.id;
		applyMutation(b, actor, { id: 'plan-1', type: 'plan_meal', recipeId: id });
		expect(getCheckView(b, weekly).lines.map((l) => l.name)).toEqual([
			'Gehakt',
			'Uien',
			'Lasagnevellen'
		]);
	});

	it('linking twice gives the same recipe; the author family gets its own recipe', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const pub = publish(bolo);
		expect(linkPublic(system, b, actor, bId, pub)).toBe(linkPublic(system, b, actor, bId, pub));
		expect(linkPublic(system, a, actor, aId, pub)).toBe(bolo);
	});

	it('follows the author’s changes on the next sync', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const id = linkPublic(system, b, actor, bId, publish(bolo));
		expect(syncLinked(system, b, bId)).toBe(0);

		saveRecipe(a, actor, {
			...bolognese,
			id: bolo,
			ingredients: [
				...bolognese.ingredients,
				{ item: { name: 'Passata' }, qty: [{ value: 1, unit: 'pot' }], optional: false }
			]
		});
		republishIfShared(system, a, actor, aId, bolo);
		expect(syncLinked(system, b, bId)).toBe(1);
		expect(getRecipe(b, id)!.ingredients.map((i) => i.name)).toEqual(['Gehakt', 'Uien', 'Passata']);
		expect(syncLinked(system, b, bId)).toBe(0);
	});

	it('carries the author’s icon; the family’s own pick wins, and a copy keeps it', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const setIcon = (db: Db, recipeId: number, icon: 'flame' | 'soup' | null) =>
			applyMutation(db, actor, { id: `icon-${clock++}`, type: 'set_recipe_icon', recipeId, icon });
		setIcon(a, bolo, 'flame');
		const pub = publish(bolo);
		expect(listPublic(system)[0].icon).toBe('flame');
		const id = linkPublic(system, b, actor, bId, pub);
		expect(listRecipes(b)[0]).toMatchObject({ icon: null, linkedIcon: 'flame' });

		// the author picks another: shared again, and the copy follows on the next sync
		setIcon(a, bolo, 'soup');
		republishIfShared(system, a, actor, aId, bolo);
		expect(getPublic(system, pub)!.icon).toBe('soup');
		expect(syncLinked(system, b, bId)).toBe(1);
		expect(getRecipe(b, id)).toMatchObject({ icon: null, linkedIcon: 'soup' });

		// "Eigen kopie maken": the author's icon becomes the family's own
		b.transaction((tx) => unlinkRecipe(tx, actor, id));
		expect(getRecipe(b, id)).toMatchObject({ icon: 'soup', linkedIcon: null });
	});

	it('keeps the family’s product after they merged it into another', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const id = linkPublic(system, b, actor, bId, publish(bolo));
		const kip = (n: string) => b.select().from(items).where(eq(items.name, n)).get()!.id;
		saveRecipe(b, actor, {
			name: 'Iets',
			servings: null,
			instructions: null,
			ingredients: [{ item: { name: 'Rundsgehakt' }, qty: [], optional: false }]
		});
		b.transaction((tx) => mergeItems(tx, actor, kip('Gehakt'), kip('Rundsgehakt')));

		saveRecipe(a, actor, { ...bolognese, id: bolo, servings: 6 });
		republishIfShared(system, a, actor, aId, bolo);
		syncLinked(system, b, bId);
		expect(getRecipe(b, id)!.ingredients.map((i) => i.name)).toEqual(['Rundsgehakt', 'Uien']);
	});

	it('becomes the family’s own recipe when the author stops sharing it', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const id = linkPublic(system, b, actor, bId, publish(bolo));
		unpublishRecipe(system, a, actor, aId, bolo);
		expect(syncLinked(system, b, bId)).toBe(1);
		const r = getRecipe(b, id)!;
		expect(r.linkedPublicId).toBeNull();
		expect(r.ingredients).toHaveLength(2);
		saveRecipe(b, actor, { ...bolognese, id, name: 'Onze bolognese' });
		expect(getRecipe(b, id)!.name).toBe('Onze bolognese');
	});

	it('archiving the author’s recipe stops sharing (via unpublish); a disabled family is left as is', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const id = linkPublic(system, b, actor, bId, publish(bolo));
		setHouseholdDisabled(system, aId, true);
		saveRecipe(a, actor, { ...bolognese, id: bolo, servings: 2 });
		republishIfShared(system, a, actor, aId, bolo);
		expect(syncLinked(system, b, bId)).toBe(0);
		expect(getRecipe(b, id)!.linkedPublicId).not.toBeNull();

		archiveRecipe(a, actor, bolo);
		unpublishRecipe(system, a, actor, aId, bolo);
		expect(syncLinked(system, b, bId)).toBe(1);
	});

	it('"Eigen kopie maken" unlinks and makes it editable', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const id = linkPublic(system, b, actor, bId, publish(bolo));
		b.transaction((tx) => unlinkRecipe(tx, actor, id));
		expect(b.select().from(recipes).where(eq(recipes.id, id)).get()!.linkedPublicId).toBeNull();
		expect(saveRecipe(b, actor, { ...bolognese, id })).toBe(id);
	});
});

describe('structure on shared recipes', () => {
	const structure = {
		parts: [
			{ id: 'saus', name: 'Saus', recipe: 'L1', steps: [] },
			{
				id: 'af',
				name: 'Afwerken',
				steps: [
					{ id: 'lagen', text: 'Leg laagjes.', uses: [{ ref: 'L1' }, { ref: 'L2' }], minutes: 10 }
				]
			}
		]
	};

	it('travels with the recipe, fits the linking family, and stops when it is stale', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const las = saveRecipe(a, actor, lasagne(bolo));
		setRecipeStructure(a, actor, las, structure);
		const publicId = publish(las);

		// the public page and the linking family both get it
		expect(getPublicCook(system, publicId)?.structure?.parts.map((p) => p.id)).toEqual([
			'saus',
			'af'
		]);
		const linked = linkPublic(system, b, actor, bId, publicId);
		const copy = getCookRecipe(b, linked)!;
		expect(copy.structure?.parts[1].steps[0].uses).toEqual([{ ref: 'L1' }, { ref: 'L2' }]);
		expect(copy.structureStale).toBe(false);

		// a linked recipe can't be restructured here
		expect(() => setRecipeStructure(b, actor, linked, structure)).toThrow(/read-only/);

		// the author edits the method: the structure is stale, so it isn't shared any more
		const r = getRecipe(a, las)!;
		saveRecipe(a, actor, { ...lasagne(bolo), id: las, instructions: 'Nieuwe bereiding.' });
		expect(r.structure).not.toBeNull();
		publish(las);
		expect(getPublicCook(system, publicId)?.structure).toBeNull();
		syncLinked(system, b, bId);
		expect(getCookRecipe(b, linked)?.structure).toBeNull();
	});

	it('is kept by "Eigen kopie maken"', () => {
		const bolo = saveRecipe(a, actor, bolognese);
		const las = saveRecipe(a, actor, lasagne(bolo));
		setRecipeStructure(a, actor, las, structure);
		const linked = linkPublic(system, b, actor, bId, publish(las));
		b.transaction((tx) => unlinkRecipe(tx, actor, linked));
		expect(getCookRecipe(b, linked)?.structure?.parts).toHaveLength(2);
		expect(setRecipeStructure(b, actor, linked, null)).toBeNull();
	});
});

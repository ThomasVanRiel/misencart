import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_PHOTO_BYTES } from '../../photo';
import { migrateDb, openDb, type Db } from '../db/client';
import { events } from '../db/schema';
import { seed } from '../db/seed';
import { MutationError } from '../list/mutations';
import { getRecipePhoto, photoType, PhotoError, removeRecipePhoto, setRecipePhoto } from './photo';
import { archiveRecipe, getRecipe, saveRecipe } from './recipes';

const actor = { memberId: null };
const jpeg = (size = 64) => {
	const b = new Uint8Array(size);
	b.set([0xff, 0xd8, 0xff, 0xe0]);
	return b;
};
const webp = new Uint8Array([
	0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20
]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);

describe('photoType', () => {
	it('tells JPEG, PNG and WebP from their first bytes', () => {
		expect(photoType(jpeg())).toBe('image/jpeg');
		expect(photoType(png)).toBe('image/png');
		expect(photoType(webp)).toBe('image/webp');
	});

	it('refuses anything else', () => {
		expect(photoType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">'))).toBe(
			null
		);
		expect(photoType(new TextEncoder().encode('GIF89a'))).toBe(null);
		expect(photoType(new Uint8Array())).toBe(null);
	});
});

describe('recipe photos', () => {
	let db: Db;
	let recipeId: number;

	beforeEach(() => {
		db = openDb(':memory:');
		migrateDb(db);
		seed(db, 'nl');
		recipeId = saveRecipe(db, actor, {
			name: 'Lasagne',
			servings: 4,
			instructions: null,
			ingredients: []
		});
	});

	it('has none until one is set', () => {
		expect(getRecipe(db, recipeId)!.photo).toBeNull();
		expect(getRecipePhoto(db, recipeId)).toBeNull();
	});

	it('sets, replaces and removes the photo, logging each', () => {
		const first = setRecipePhoto(db, actor, recipeId, jpeg());
		expect(getRecipe(db, recipeId)!.photo).toBe(first);
		expect(getRecipePhoto(db, recipeId)!.type).toBe('image/jpeg');

		const second = setRecipePhoto(db, actor, recipeId, webp);
		expect(second).not.toBe(first);
		expect(getRecipe(db, recipeId)!.photo).toBe(second);
		expect(getRecipePhoto(db, recipeId)!.type).toBe('image/webp');

		removeRecipePhoto(db, actor, recipeId);
		removeRecipePhoto(db, actor, recipeId); // nothing left: no second event
		expect(getRecipe(db, recipeId)!.photo).toBeNull();

		const logged = db
			.select({ type: events.type })
			.from(events)
			.orderBy(events.id)
			.all()
			.map((e) => e.type)
			.filter((type) => type.startsWith('recipe_photo'));
		expect(logged).toEqual(['recipe_photo_set', 'recipe_photo_set', 'recipe_photo_removed']);
	});

	it('refuses what is not a photo, too large, or for a recipe that is gone', () => {
		expect(() => setRecipePhoto(db, actor, recipeId, png.slice(0, 4))).toThrow(PhotoError);
		expect(() => setRecipePhoto(db, actor, recipeId, jpeg(MAX_PHOTO_BYTES + 1))).toThrow(
			PhotoError
		);
		expect(() => setRecipePhoto(db, actor, 9999, jpeg())).toThrow(MutationError);
		archiveRecipe(db, actor, recipeId);
		expect(() => setRecipePhoto(db, actor, recipeId, jpeg())).toThrow(MutationError);
		expect(db.select().from(events).where(eq(events.type, 'recipe_photo_set')).all()).toEqual([]);
	});
});

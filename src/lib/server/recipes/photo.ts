import { and, eq, isNull } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { MAX_PHOTO_BYTES, type PhotoType } from '../../photo';
import type { Db } from '../db/client';
import { recipePhotos, recipes } from '../db/schema';
import { logEvent, MutationError, type Actor } from '../list/mutations';

/** What the bytes are, from their first bytes (never the client's Content-Type); null = not a photo we keep. */
export function photoType(bytes: Uint8Array): PhotoType | null {
	const at = (offset: number, ...values: number[]) =>
		values.every((v, i) => bytes[offset + i] === v);
	if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
	if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
	// RIFF....WEBP
	if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
	return null;
}

export class PhotoError extends Error {
	constructor(
		public status: 400 | 404 | 413 | 415,
		message: string
	) {
		super(message);
	}
}

function requireRecipe(db: Db, recipeId: number) {
	const found = db
		.select({ id: recipes.id })
		.from(recipes)
		.where(and(eq(recipes.id, recipeId), isNull(recipes.archivedAt)))
		.get();
	if (!found) throw new MutationError(404, 'recipe not found');
}

/** Sets (or replaces) the recipe's photo; returns its new version. */
export function setRecipePhoto(db: Db, actor: Actor, recipeId: number, bytes: Uint8Array): string {
	if (bytes.length > MAX_PHOTO_BYTES) throw new PhotoError(413, 'photo too large');
	const type = photoType(bytes);
	if (!type) throw new PhotoError(415, 'not a JPEG, PNG or WebP image');
	requireRecipe(db, recipeId);
	const version = randomBytes(6).toString('base64url');
	const values = {
		type,
		data: Buffer.from(bytes),
		version,
		memberId: actor.memberId,
		updatedAt: new Date().toISOString()
	};
	db.transaction((tx) => {
		tx.insert(recipePhotos)
			.values({ recipeId, ...values })
			.onConflictDoUpdate({ target: recipePhotos.recipeId, set: values })
			.run();
		logEvent(tx, actor, 'recipe_photo_set', {
			payload: { recipeId, bytes: bytes.length, type }
		});
	});
	return version;
}

export function removeRecipePhoto(db: Db, actor: Actor, recipeId: number): void {
	db.transaction((tx) => {
		const changed = tx
			.delete(recipePhotos)
			.where(eq(recipePhotos.recipeId, recipeId))
			.run().changes;
		if (changed) logEvent(tx, actor, 'recipe_photo_removed', { payload: { recipeId } });
	});
}

export function getRecipePhoto(
	db: Db,
	recipeId: number
): { type: string; data: Buffer; version: string } | null {
	return (
		db
			.select({ type: recipePhotos.type, data: recipePhotos.data, version: recipePhotos.version })
			.from(recipePhotos)
			.where(eq(recipePhotos.recipeId, recipeId))
			.get() ?? null
	);
}

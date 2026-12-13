/** Recipe photos: the device shrinks a photo to this before uploading (longest side, px)... */
export const PHOTO_MAX_SIDE = 1600;
/**
 * ...and the server refuses anything larger than this (bytes). Stays under adapter-node's default
 * BODY_SIZE_LIMIT (512K); the device lowers quality and size until the photo fits.
 */
export const MAX_PHOTO_BYTES = 500 * 1024;

export type PhotoType = 'image/jpeg' | 'image/png' | 'image/webp';

/** The photo's address; the version changes with every upload, so it can be cached for good. */
export function photoUrl(recipeId: number, version: string): string {
	return `/api/recipes/${recipeId}/photo?v=${encodeURIComponent(version)}`;
}

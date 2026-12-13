import { MAX_PHOTO_BYTES, PHOTO_MAX_SIDE } from '#lib/photo.ts';

/** Sizes and qualities tried in turn until the photo fits under MAX_PHOTO_BYTES. */
const ATTEMPTS: { side: number; quality: number }[] = [
	{ side: PHOTO_MAX_SIDE, quality: 0.82 },
	{ side: PHOTO_MAX_SIDE, quality: 0.68 },
	{ side: 1200, quality: 0.7 },
	{ side: 900, quality: 0.7 }
];

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
	return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * A phone photo (often 3–10 MB) shrunk to a small WebP, or JPEG where the browser can't write
 * WebP. Turned upright from its EXIF orientation; other metadata (location!) is dropped.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	try {
		for (const { side, quality } of ATTEMPTS) {
			const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(bitmap.width * scale);
			canvas.height = Math.round(bitmap.height * scale);
			const ctx = canvas.getContext('2d');
			if (!ctx) throw new Error('no canvas');
			ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
			let blob = await encode(canvas, 'image/webp', quality);
			// Safari falls back to PNG when it can't write WebP
			if (!blob || blob.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg', quality);
			if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
		}
	} finally {
		bitmap.close();
	}
	throw new Error('photo too large');
}

/** Shrinks and uploads; returns the new version, or null when it didn't work. */
export async function uploadRecipePhoto(recipeId: number, file: Blob): Promise<string | null> {
	try {
		const photo = await shrinkPhoto(file);
		const res = await fetch(`/api/recipes/${recipeId}/photo`, {
			method: 'PUT',
			headers: { 'content-type': photo.type },
			body: photo
		});
		if (!res.ok) return null;
		const { version } = (await res.json()) as { version: string };
		return version;
	} catch {
		return null;
	}
}

export async function removeRecipePhoto(recipeId: number): Promise<boolean> {
	const res = await fetch(`/api/recipes/${recipeId}/photo`, { method: 'DELETE' }).catch(() => null);
	return !!res?.ok;
}

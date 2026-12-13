import { error, json } from '@sveltejs/kit';
import { publish } from '#lib/server/bus.ts';
import { forApi } from '#lib/server/auth/api.ts';
import { MutationError } from '#lib/server/list/mutations.ts';
import {
	getRecipePhoto,
	PhotoError,
	removeRecipePhoto,
	setRecipePhoto
} from '#lib/server/recipes/photo.ts';
import { MAX_PHOTO_BYTES } from '#lib/photo.ts';
import type { RequestHandler } from './$types';

function recipeId(raw: string): number {
	const id = Number(raw);
	if (!Number.isSafeInteger(id) || id <= 0) error(400);
	return id;
}

/** The recipe's photo. Its URL carries the version, so a browser may keep it for good. */
export const GET: RequestHandler = ({ params, locals, url }) => {
	const { db } = forApi(locals);
	const photo = getRecipePhoto(db, recipeId(params.id));
	if (!photo) error(404);
	const current = url.searchParams.get('v') === photo.version;
	return new Response(new Uint8Array(photo.data), {
		headers: {
			'content-type': photo.type,
			'x-content-type-options': 'nosniff',
			'cache-control': current ? 'private, max-age=31536000, immutable' : 'private, no-cache'
		}
	});
};

/** Sets or replaces the photo: the image bytes as the body (resized on the device). */
export const PUT: RequestHandler = async ({ params, locals, request }) => {
	const id = recipeId(params.id);
	const { db, householdId, actor } = forApi(locals);
	const declared = Number(request.headers.get('content-length'));
	if (declared > MAX_PHOTO_BYTES) error(413, 'photo too large');
	const bytes = new Uint8Array(await request.arrayBuffer());
	try {
		const version = setRecipePhoto(db, actor, id, bytes);
		publish(householdId, { scope: 'list' });
		return json({ version });
	} catch (e) {
		if (e instanceof PhotoError || e instanceof MutationError) error(e.status, e.message);
		throw e;
	}
};

export const DELETE: RequestHandler = ({ params, locals }) => {
	const id = recipeId(params.id);
	const { db, householdId, actor } = forApi(locals);
	removeRecipePhoto(db, actor, id);
	publish(householdId, { scope: 'list' });
	return new Response(null, { status: 204 });
};

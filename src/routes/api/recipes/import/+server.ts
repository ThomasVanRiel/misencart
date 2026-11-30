import { error, json } from '@sveltejs/kit';
import { TRANSLATE_API_KEY, TRANSLATE_API_URL, TRANSLATE_MODEL } from '$app/env/private';
import { forApi } from '#lib/server/auth/api.ts';
import { importRecipe, MAX_IMPORT_TEXT } from '#lib/server/import/import.ts';
import type { RequestHandler } from './$types';

/** Pasted recipe text → confirmation view (nothing is saved yet). */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { db } = forApi(locals);
	const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
	const text = body?.text;
	if (typeof text !== 'string' || !text.trim() || text.length > MAX_IMPORT_TEXT)
		error(400, 'text needed');
	const llm = TRANSLATE_API_URL
		? { url: TRANSLATE_API_URL, key: TRANSLATE_API_KEY, model: TRANSLATE_MODEL }
		: undefined;
	return json(await importRecipe(db, text, llm));
};

import { error, json } from '@sveltejs/kit';
import { forApi } from '#lib/server/auth/api.ts';
import { publish } from '#lib/server/bus.ts';
import { applyMutation, MutationError } from '#lib/server/list/mutations.ts';
import { currentVersion } from '#lib/server/list/queries.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { republishIfShared } from '#lib/server/sharing/public.ts';
import {
	MAX_BATCH,
	parseMutation,
	type BatchItemResult,
	type BatchResponse
} from '#lib/mutations.ts';
import type { RequestHandler } from './$types';

/** Apply a batch of client mutations in order. Each one is atomic and idempotent on its id. */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) {
		error(415, 'expected application/json');
	}
	const body: unknown = await request.json().catch(() => null);
	const raw = (body as { mutations?: unknown } | null)?.mutations;
	if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_BATCH) {
		error(400, 'expected { mutations: [...] }');
	}

	const { db, householdId, actor } = forApi(locals);

	const results: BatchItemResult[] = raw.map((item) => {
		const m = parseMutation(item);
		if (typeof m === 'string') return { ok: false, status: 400, error: m };
		try {
			const result = applyMutation(db, actor, m);
			// a shared recipe's icon is part of what other families see
			if (m.type === 'set_recipe_icon')
				republishIfShared(getSystem(), db, actor, householdId, m.recipeId);
			return { ok: true, result };
		} catch (e) {
			if (e instanceof MutationError) return { ok: false, status: e.status, error: e.message };
			throw e;
		}
	});

	if (results.some((r) => r.ok)) publish(householdId, { scope: 'list' });
	return json({ results, version: currentVersion(db) } satisfies BatchResponse);
};

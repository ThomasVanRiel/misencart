import { error, json } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/index.ts';
import { publish } from '#lib/server/bus.ts';
import { applyMutation, MutationError } from '#lib/server/list/mutations.ts';
import { currentVersion } from '#lib/server/list/queries.ts';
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

	const db = getDb();
	const actor = { memberId: locals.session?.memberId ?? null };

	const results: BatchItemResult[] = raw.map((item) => {
		const m = parseMutation(item);
		if (typeof m === 'string') return { ok: false, status: 400, error: m };
		try {
			return { ok: true, result: applyMutation(db, actor, m) };
		} catch (e) {
			if (e instanceof MutationError) return { ok: false, status: e.status, error: e.message };
			throw e;
		}
	});

	if (results.some((r) => r.ok)) publish({ scope: 'list' });
	return json({ results, version: currentVersion(db) } satisfies BatchResponse);
};

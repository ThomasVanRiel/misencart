/**
 * Ticks from a paired watch (docs/WATCH.md): tick, untick, not_bought, start_trip and end_trip,
 * each atomic and idempotent on its id, so the watch can replay its offline queue. The hook has
 * checked the token (scope `shop` or `full`).
 */
import { error, json } from '@sveltejs/kit';
import { forWatch } from '#lib/server/auth/api.ts';
import { publish } from '#lib/server/bus.ts';
import { applyMutation, MutationError } from '#lib/server/list/mutations.ts';
import { currentVersion } from '#lib/server/list/queries.ts';
import { parseWatchBatch } from '#lib/server/watch/mutations.ts';
import type { BatchItemResult, BatchResponse } from '#lib/mutations.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!request.headers.get('content-type')?.startsWith('application/json')) {
		error(415, 'expected application/json');
	}
	const batch = parseWatchBatch(await request.json().catch(() => null));
	if (!batch) error(400, 'expected { mutations: [...] }');

	const { db, householdId, actor } = forWatch(locals);
	const results: BatchItemResult[] = batch.map((m) => {
		if (typeof m === 'string') return { ok: false, status: 400, error: m };
		try {
			return { ok: true, result: applyMutation(db, actor, m) };
		} catch (e) {
			if (e instanceof MutationError) return { ok: false, status: e.status, error: e.message };
			throw e;
		}
	});

	if (results.some((r) => r.ok)) publish(householdId, { scope: 'list' });
	return json({ results, version: currentVersion(db) } satisfies BatchResponse);
};

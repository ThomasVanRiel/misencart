/**
 * Add to the list by voice or shortcut, for clients that don't speak MCP (docs/MCP.md).
 * The hook has checked the API token (`api-key` or `Authorization: Bearer`); cookies don't work
 * here. Scope `add` or `full`.
 */
import { json } from '@sveltejs/kit';
import { forMcp } from '#lib/server/auth/api.ts';
import { publish } from '#lib/server/bus.ts';
import { addByVoice, parseVoiceRequest, VoiceError } from '#lib/server/mcp/voice.ts';
import { toIsoDate } from '#lib/week.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	const { db, householdId, actor, token } = forMcp(locals);
	try {
		const input = await parseVoiceRequest(request);
		const result = addByVoice(
			{ db, householdId, actor, scope: token.scope, today: () => toIsoDate(new Date()) },
			input
		);
		if (result.added.length) publish(householdId, { scope: 'list' });
		return json(result);
	} catch (e) {
		if (e instanceof VoiceError) return json({ error: e.message }, { status: e.status });
		throw e;
	}
};

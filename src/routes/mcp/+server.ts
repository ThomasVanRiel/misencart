import { TRANSLATE_API_KEY, TRANSLATE_API_URL, TRANSLATE_MODEL } from '$app/env/private';
import { forMcp } from '#lib/server/auth/api.ts';
import { getSystem } from '#lib/server/db/index.ts';
import { handleMcpRequest } from '#lib/server/mcp/server.ts';
import { toIsoDate } from '#lib/week.ts';
import type { RequestHandler } from './$types';

/** MCP for agents (docs/MCP.md). The hook has checked the bearer token. */
export const POST: RequestHandler = ({ request, locals }) => {
	const { db, householdId, actor, token } = forMcp(locals);
	return handleMcpRequest(
		{
			db,
			householdId,
			actor,
			scope: token.scope,
			system: getSystem(),
			// "today" in the household's time zone (TZ env var in docker-compose.yml)
			today: () => toIsoDate(new Date()),
			llm: TRANSLATE_API_URL
				? { url: TRANSLATE_API_URL, key: TRANSLATE_API_KEY, model: TRANSLATE_MODEL }
				: undefined
		},
		request
	);
};

/** Stateless: no server-initiated streams and no sessions to end. */
const notAllowed: RequestHandler = () =>
	new Response(null, { status: 405, headers: { allow: 'POST' } });
export const GET = notAllowed;
export const DELETE = notAllowed;

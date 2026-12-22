/**
 * The MCP server for one request (stateless): only the tools (and resources and prompts) the
 * token's scope allows are listed or callable. Every tool wraps the app's own server functions.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import type { Locale } from '../../i18n/locales';
import { familyLanguage } from '../db/language';
import type { ApiTokenScope } from '../db/schema';
import { registerPrompts } from './prompts';
import { registerResources } from './resources';
import { runTool, type McpContext, type ToolDef } from './tool';
import { ALL_TOOLS } from './tools/index';

export { ALL_TOOLS };

export function toolsFor(scope: ApiTokenScope): ToolDef[] {
	return ALL_TOOLS.filter((t) => t.scopes.includes(scope));
}

const LANGUAGE_NAMES: Record<Locale, string> = {
	en: 'English',
	nl: 'Dutch (Flemish)',
	fr: 'French'
};

const instructions = (language: Locale) =>
	`MiseEnCart is a family's shared shopping list with a week menu and recipes. The family names products and meals in ${LANGUAGE_NAMES[language]}, as they type them; keep new names in that language.
- Only put on the list what the user names. Planning a meal never adds its ingredients: someone in the family checks those in the app, because only they know what is in the cupboard.
- Prefer existing products: when add_items returns candidates, ask or pick the exact name.
- Everything you change shows up live on the family's phones, under the name of the member this connection acts as.`;

export function buildMcpServer(ctx: McpContext): McpServer {
	const server = new McpServer(
		{ name: 'misencart', version: '1.0.0' },
		{ instructions: instructions(familyLanguage(ctx.db)) }
	);
	for (const def of toolsFor(ctx.scope)) {
		server.registerTool(
			def.name,
			{
				title: def.title,
				description: def.description,
				inputSchema: def.input,
				annotations: {
					readOnlyHint: !def.write,
					destructiveHint: def.write
						? ['remove_entry', 'remove_meal', 'set_day_note', 'set_family_note'].includes(def.name)
						: undefined,
					openWorldHint: false
				}
			},
			(args: unknown) => runTool(ctx, def, args)
		);
	}
	registerResources(server, ctx);
	registerPrompts(server, ctx.scope);
	return server;
}

/**
 * Streamable HTTP, stateless: a fresh server and transport per request and plain JSON
 * responses (no streams, so no proxy changes).
 */
export async function handleMcpRequest(ctx: McpContext, request: Request): Promise<Response> {
	const server = buildMcpServer(ctx);
	const transport = new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
		enableJsonResponse: true
	});
	await server.connect(transport);
	try {
		return await transport.handleRequest(request);
	} finally {
		await server.close();
	}
}

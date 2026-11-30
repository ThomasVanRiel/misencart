/**
 * The MCP server for one request (stateless): only the tools the token's scope allows are
 * listed or callable. Every tool wraps the app's own server functions.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import type { ApiTokenScope } from '../db/schema';
import { runTool, type McpContext, type ToolDef } from './tool';
import { listTools } from './tools/list';
import { productTools } from './tools/products';
import { recipeTools } from './tools/recipes';
import { weekTools } from './tools/week';

export const ALL_TOOLS: ToolDef[] = [...listTools, ...productTools, ...weekTools, ...recipeTools];

export function toolsFor(scope: ApiTokenScope): ToolDef[] {
	return ALL_TOOLS.filter((t) => t.scopes.includes(scope));
}

const INSTRUCTIONS = `MiseEnCart is a family's shared shopping list with a week menu and recipes. Product and meal names are Dutch (Flemish), as the family types them; keep them Dutch.
- Only put on the list what the user names. Planning a meal never adds its ingredients: someone in the family checks those in the app ("Nakijken"), because only they know what is in the cupboard.
- Prefer existing products: when add_items returns candidates, ask or pick the exact name.
- Everything you change shows up live on the family's phones, under the name of the member this connection acts as.`;

export function buildMcpServer(ctx: McpContext): McpServer {
	const server = new McpServer(
		{ name: 'misencart', version: '1.0.0' },
		{ instructions: INSTRUCTIONS }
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
						? ['remove_entry', 'remove_meal'].includes(def.name)
						: undefined,
					openWorldHint: false
				}
			},
			(args: unknown) => runTool(ctx, def, args)
		);
	}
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

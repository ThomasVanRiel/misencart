/**
 * MCP resources: the list, this week's menu and the recipes as readable documents, for clients
 * that let a person attach them to a conversation. Each one is the matching read tool's
 * result, so there's one source of truth; the same scopes apply.
 */
import { ResourceTemplate, type McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { t } from '../../i18n/index';
import type { ApiTokenScope } from '../db/schema';
import { listRecipes } from '../recipes/recipes';
import { ToolError, type McpContext } from './tool';
import { findTool } from './tools/index';

export interface ResourceDef {
	name: string;
	uri: string;
	title: string;
	description: string;
	tool: string;
	args: Record<string, unknown>;
}

/** Built per request: titles are in the connection's language. */
export function resources(): ResourceDef[] {
	const titles = t.mcpResources;
	return [
		{
			name: 'weekly_list',
			uri: 'misencart://list/weekly',
			title: titles.weekly,
			description: 'What is on the weekly shopping list now (same as get_list for "weekly").',
			tool: 'get_list',
			args: { list: 'weekly' }
		},
		{
			name: 'bulk_list',
			uri: 'misencart://list/bulk',
			title: titles.bulk,
			description: 'What is on the occasional big-shop list (same as get_list for "bulk").',
			tool: 'get_list',
			args: { list: 'bulk' }
		},
		{
			name: 'current_week',
			uri: 'misencart://week/current',
			title: titles.week,
			description: "This week's meals per day (same as get_week).",
			tool: 'get_week',
			args: {}
		},
		{
			name: 'recipes',
			uri: 'misencart://recipes',
			title: titles.recipes,
			description: "The family's recipes, most used first (same as list_recipes).",
			tool: 'list_recipes',
			args: {}
		}
	];
}

export const RECIPE_TEMPLATE = 'misencart://recipes/{recipe_id}';

/** A resource is available when its tool is: the same scopes. */
export function resourcesFor(scope: ApiTokenScope): ResourceDef[] {
	return resources().filter((r) => findTool(r.tool).scopes.includes(scope));
}

/** Run a read tool for a resource and return its JSON text. */
export async function readVia(
	ctx: McpContext,
	toolName: string,
	args: Record<string, unknown>
): Promise<string> {
	const def = findTool(toolName);
	if (def.write || !def.scopes.includes(ctx.scope)) throw new Error(`not readable: ${toolName}`);
	const result = await def.run(ctx, z.object(def.input).parse(args));
	return JSON.stringify(result, null, 2);
}

export function registerResources(server: McpServer, ctx: McpContext): void {
	for (const r of resourcesFor(ctx.scope)) {
		server.registerResource(
			r.name,
			r.uri,
			{ title: r.title, description: r.description, mimeType: 'application/json' },
			async (uri) => ({
				contents: [
					{ uri: uri.href, mimeType: 'application/json', text: await readVia(ctx, r.tool, r.args) }
				]
			})
		);
	}
	if (!findTool('get_recipe').scopes.includes(ctx.scope)) return;
	server.registerResource(
		'recipe',
		new ResourceTemplate(RECIPE_TEMPLATE, {
			list: () => ({
				resources: listRecipes(ctx.db).map((r) => ({
					uri: `misencart://recipes/${r.id}`,
					name: r.name,
					mimeType: 'application/json'
				}))
			})
		}),
		{
			title: t.mcpResources.recipe,
			description: 'One recipe with its ingredients (same as get_recipe).',
			mimeType: 'application/json'
		},
		async (uri, vars) => {
			const id = Number(vars.recipe_id);
			if (!Number.isSafeInteger(id) || id <= 0) throw new ToolError('recipe not found');
			return {
				contents: [
					{
						uri: uri.href,
						mimeType: 'application/json',
						text: await readVia(ctx, 'get_recipe', { recipe_id: id })
					}
				]
			};
		}
	);
}

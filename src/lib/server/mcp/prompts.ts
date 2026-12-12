/**
 * MCP prompts: ready-made requests a person can pick in their assistant ("Plan my week").
 * A prompt is offered only when the token's scope has every tool it relies on. Titles and texts
 * are in the connection's language (`t`, set per request from the token).
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { t as messages } from '../../i18n/index';
import type { ApiTokenScope } from '../db/schema';
import { findTool } from './tools/index';

type Args = Record<string, string | undefined>;

export interface PromptDef {
	name: string;
	title: string;
	description: string;
	/** tools the prompt asks the assistant to use */
	tools: string[];
	args: z.ZodRawShape;
	text(args: Args): string;
}

/** Built per request: `t` follows the connection's language. */
export function prompts(): PromptDef[] {
	const t = messages.mcpPrompts;
	return [
		{
			name: 'what_to_buy',
			...t.whatToBuy,
			tools: ['get_list', 'get_regulars'],
			args: {},
			text: () => t.whatToBuy.text
		},
		{
			name: 'add_to_list',
			...t.addToList,
			tools: ['add_items'],
			args: { items: z.string().min(1).max(2000).describe(t.addToList.itemsArg) },
			text: (a) => t.addToList.text(a.items ?? '')
		},
		{
			name: 'plan_week',
			...t.planWeek,
			tools: ['get_week', 'suggest_meals', 'get_expiring', 'add_meal'],
			args: {
				meals: z.string().max(20).optional().describe(t.planWeek.mealsArg),
				notes: z.string().max(500).optional().describe(t.planWeek.notesArg)
			},
			text: (a) => t.planWeek.text(a.meals, a.notes)
		},
		{
			name: 'structure_recipe',
			...t.structure,
			tools: ['list_recipes', 'get_recipe', 'set_recipe_structure'],
			args: {
				recipe: z.string().min(1).max(100).describe(t.structure.recipeArg),
				redo: z.string().max(10).optional().describe(t.structure.redoArg)
			},
			text: (a) => t.structure.text(a.recipe ?? 'all', /^(ja|yes|oui)$/i.test(a.redo?.trim() ?? ''))
		},
		{
			name: 'cook',
			...t.cook,
			tools: ['list_recipes', 'get_recipe'],
			args: {
				recipe: z.string().min(1).max(100).describe(t.cook.recipeArg),
				servings: z.string().max(10).optional().describe(t.cook.servingsArg)
			},
			text: (a) => t.cook.text(a.recipe ?? '', a.servings?.trim() || undefined)
		},
		{
			name: 'categorize',
			...t.categorize,
			tools: ['get_categories', 'set_categories'],
			args: { scope: z.string().max(20).optional().describe(t.categorize.scopeArg) },
			text: (a) => t.categorize.text(/^(alles|all|tout)$/i.test(a.scope?.trim() ?? ''))
		},
		{
			name: 'check_expiring',
			...t.expiring,
			tools: ['get_expiring', 'get_week'],
			args: {},
			text: () => t.expiring.text
		}
	];
}

export function promptsFor(scope: ApiTokenScope): PromptDef[] {
	return prompts().filter((p) => p.tools.every((name) => findTool(name).scopes.includes(scope)));
}

export function registerPrompts(server: McpServer, scope: ApiTokenScope): void {
	for (const p of promptsFor(scope)) {
		server.registerPrompt(
			p.name,
			{ title: p.title, description: p.description, argsSchema: p.args },
			(args) => ({
				messages: [{ role: 'user', content: { type: 'text', text: p.text(args as Args) } }]
			})
		);
	}
}

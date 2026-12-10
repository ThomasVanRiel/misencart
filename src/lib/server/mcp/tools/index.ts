import type { ToolDef } from '../tool';
import { categoryTools } from './categories';
import { listTools } from './list';
import { productTools } from './products';
import { recipeTools } from './recipes';
import { weekTools } from './week';

export const ALL_TOOLS: ToolDef[] = [
	...listTools,
	...productTools,
	...categoryTools,
	...weekTools,
	...recipeTools
];

export function findTool(name: string): ToolDef {
	const def = ALL_TOOLS.find((t) => t.name === name);
	if (!def) throw new Error(`no tool ${name}`);
	return def;
}

/**
 * Tool plumbing for the MCP server: the per-request context, tool definitions with their
 * scopes, and running one tool (validate, call, publish after writes, format the result).
 * Tools are thin wrappers over the same server functions the app uses.
 */
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { newMutationId, type Mutation, type MutationResult } from '../../mutations';
import { isIsoDate, type IsoDate } from '../../week';
import { publish } from '../bus';
import type { Db } from '../db/client';
import { lists, type ApiTokenScope, type ListKind } from '../db/schema';
import type { LlmConfig } from '../import/llm';
import type { SystemDb } from '../system/households';
import { applyMutation, MutationError, type Actor } from '../list/mutations';

export interface McpContext {
	db: Db;
	householdId: number;
	actor: Actor;
	scope: ApiTokenScope;
	/** "today" in the household's time zone */
	today: () => IsoDate;
	/** the optional recipe-translation LLM, as configured for the app */
	llm?: LlmConfig;
	/** the system database, to republish a shared recipe after a change (absent in tests) */
	system?: SystemDb;
}

/** A tool's failure the agent should see (bad id, nothing found). */
export class ToolError extends Error {}

export interface ToolDef<S extends z.ZodRawShape = z.ZodRawShape> {
	name: string;
	/** token scopes that see (and may call) this tool */
	scopes: readonly ApiTokenScope[];
	title: string;
	description: string;
	input: S;
	/** changes data: live updates are published afterwards */
	write: boolean;
	run(ctx: McpContext, args: z.infer<z.ZodObject<S>>): unknown;
}

export const R = ['read', 'add', 'full'] as const;
export const RF = ['read', 'full'] as const;
export const AF = ['add', 'full'] as const;
export const F = ['full'] as const;

export function tool<S extends z.ZodRawShape>(def: ToolDef<S>): ToolDef {
	return def;
}

export interface ToolResult {
	[key: string]: unknown;
	content: { type: 'text'; text: string }[];
	isError?: boolean;
}

/** Validate, run, publish after a successful write, and wrap the result as JSON text. */
export async function runTool(
	ctx: McpContext,
	def: ToolDef,
	rawArgs: unknown
): Promise<ToolResult> {
	if (!def.scopes.includes(ctx.scope)) return errorResult(`tool not available: ${def.name}`);
	const parsed = z.object(def.input).safeParse(rawArgs ?? {});
	if (!parsed.success) return errorResult(z.prettifyError(parsed.error));
	try {
		const result = await def.run(ctx, parsed.data);
		if (def.write) publish(ctx.householdId, { scope: 'list' });
		return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
	} catch (e) {
		if (e instanceof ToolError || e instanceof MutationError) return errorResult(e.message);
		throw e;
	}
}

function errorResult(message: string): ToolResult {
	return { content: [{ type: 'text', text: message }], isError: true };
}

/** Optional on write tools: a retry with the same key doesn't apply the change twice. */
export const requestId = z
	.string()
	.min(1)
	.max(100)
	.optional()
	.describe(
		'Optional unique id for this request. Repeating the call with the same request_id does not apply it twice.'
	);

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/**
 * Apply one app mutation as this token. With a request key the mutation id is derived from it,
 * so a retried call is a no-op (the stored result comes back).
 */
export function mutate(
	ctx: McpContext,
	m: DistributiveOmit<Mutation, 'id'>,
	key?: string
): MutationResult {
	const id = key
		? 'mcp-' +
			createHash('sha256')
				.update(`${ctx.actor.tokenId ?? 0}:${key}`)
				.digest('hex')
				.slice(0, 40)
		: newMutationId();
	return applyMutation(ctx.db, ctx.actor, { ...m, id });
}

export const listKind = z
	.enum(['weekly', 'bulk'])
	.default('weekly')
	.describe('"weekly" = Wekelijks (the weekly shop), "bulk" = Grote inkoop (occasional big shop)');

export function listByKind(db: Db, kind: ListKind): { id: number; kind: ListKind; name: string } {
	const list = db.select().from(lists).where(eq(lists.kind, kind)).get();
	if (!list) throw new ToolError(`list not found: ${kind}`);
	return list;
}

export const isoDate = z.string().refine(isIsoDate, 'expected a date as YYYY-MM-DD');

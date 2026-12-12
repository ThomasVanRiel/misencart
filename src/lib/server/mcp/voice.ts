/**
 * `POST /api/add` for voice assistants and shortcuts that don't speak MCP (Home Assistant,
 * Siri Shortcuts, a script): text in, the same adding as `add_items`, plus one sentence to read
 * out in the connection's language. A voice assistant can't answer "Did you mean …?", so a name that is the same word
 * as a product (singular/plural) goes to that product, and anything else becomes a new product;
 * duplicates can be merged later when tidying products.
 */
import { t } from '../../i18n/index';
import type { ListKind } from '../db/schema';
import { AF, ToolError, type McpContext } from './tool';
import { addItems } from './tools/list';

export const MAX_VOICE_TEXT = 2000;

export interface VoiceInput {
	text: string;
	list: ListKind;
	request_id?: string;
}

export interface VoiceResult {
	list: ListKind;
	added: { input: string; product: string; new_product: boolean; amount_on_list: string | null }[];
	failed: { input: string; error: string }[];
	/** one sentence for the assistant to say */
	speech: string;
}

export class VoiceError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
	}
}

/** "a", "a and b", "a, b and c" */
export function joinNames(names: string[]): string {
	if (names.length <= 1) return names.join('');
	return `${names.slice(0, -1).join(', ')} ${t.voice.and} ${names[names.length - 1]}`;
}

/** Read a request body: JSON `{ text, list?, request_id? }`, a form, or plain text. */
export async function parseVoiceRequest(request: Request): Promise<VoiceInput> {
	const type = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() ?? '';
	let raw: Record<string, unknown>;
	if (type === 'application/json') {
		try {
			raw = (await request.json()) as Record<string, unknown>;
		} catch {
			throw new VoiceError(400, 'invalid JSON');
		}
		if (!raw || typeof raw !== 'object') throw new VoiceError(400, 'expected a JSON object');
	} else if (type === 'application/x-www-form-urlencoded' || type === 'multipart/form-data') {
		raw = Object.fromEntries(await request.formData());
	} else {
		raw = { text: await request.text() };
	}
	const text = typeof raw.text === 'string' ? raw.text.trim() : '';
	if (!text) throw new VoiceError(400, 'text is required');
	if (text.length > MAX_VOICE_TEXT) throw new VoiceError(400, 'text too long');
	const list = raw.list === undefined || raw.list === '' ? 'weekly' : raw.list;
	if (list !== 'weekly' && list !== 'bulk') throw new VoiceError(400, 'list: weekly or bulk');
	const requestId =
		typeof raw.request_id === 'string' && raw.request_id ? raw.request_id.slice(0, 100) : undefined;
	return { text, list, request_id: requestId };
}

export function addByVoice(ctx: McpContext, input: VoiceInput): VoiceResult {
	if (!(AF as readonly string[]).includes(ctx.scope)) {
		throw new VoiceError(403, 'this token may not add (scope read)');
	}
	let result;
	try {
		result = addItems(ctx, { ...input, create_new: true, same_word: true });
	} catch (e) {
		if (e instanceof ToolError) throw new VoiceError(400, e.message);
		throw e;
	}
	const added = result.results
		.filter((r) => r.status === 'added')
		.map((r) => ({
			input: r.input,
			product: r.product ?? r.input,
			new_product: !!r.new_product,
			amount_on_list: r.amount_on_list ?? null
		}));
	const failed = result.results
		.filter((r) => r.status !== 'added')
		.map((r) => ({ input: r.input, error: r.error ?? r.status }));
	const sentences = [
		added.length
			? t.voice.added(joinNames(added.map((a) => a.product)), t.voice.lists[input.list])
			: t.voice.nothing,
		failed.length ? t.voice.failed(joinNames(failed.map((f) => f.input))) : ''
	];
	return { list: input.list, added, failed, speech: sentences.filter(Boolean).join(' ') };
}

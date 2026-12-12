/**
 * Optional LLM fallback for ingredient names the dictionary doesn't know. Off unless
 * TRANSLATE_API_URL is set. Sends only the unknown English names, never list data. Translates
 * to the family's language (not needed for an English family).
 * Any OpenAI-compatible chat completions endpoint works.
 */
import type { Locale } from '../../i18n/locales';

export interface LlmConfig {
	url: string;
	key?: string;
	model?: string;
	/** injectable for tests */
	fetch?: typeof fetch;
	timeoutMs?: number;
}

const TARGET: Record<Exclude<Locale, 'en'>, string> = {
	nl: 'Dutch (Flemish, Belgium) product name a household would write on its shopping list. Use plural for countable items (onions → Uien)',
	fr: 'French (Belgium) product name a household would write on its shopping list. Use plural for countable items (onions → Oignons)'
};

const prompt = (language: Exclude<Locale, 'en'>) =>
	`Translate these English recipe ingredient names to the ${TARGET[language]}, ` +
	'start with a capital letter, no quantities or preparation. Answer with only a JSON object ' +
	'mapping each input exactly to its translation.';

export async function translateWithLlm(
	names: string[],
	config: LlmConfig,
	language: Exclude<Locale, 'en'>
): Promise<Map<string, string>> {
	const result = new Map<string, string>();
	if (!names.length) return result;
	const doFetch = config.fetch ?? fetch;
	try {
		const res = await doFetch(config.url, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				...(config.key ? { authorization: `Bearer ${config.key}` } : {})
			},
			body: JSON.stringify({
				...(config.model ? { model: config.model } : {}),
				temperature: 0,
				messages: [
					{ role: 'system', content: prompt(language) },
					{ role: 'user', content: JSON.stringify(names) }
				]
			}),
			signal: AbortSignal.timeout(config.timeoutMs ?? 10_000)
		});
		if (!res.ok) return result;
		const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
		const content = body.choices?.[0]?.message?.content ?? '';
		const json = /\{[\s\S]*\}/.exec(content)?.[0];
		if (!json) return result;
		const parsed = JSON.parse(json) as Record<string, unknown>;
		for (const name of names) {
			const value = parsed[name];
			if (typeof value === 'string' && value.trim() && value.length <= 80)
				result.set(name, value.trim());
		}
	} catch {
		// unreachable service, timeout, bad JSON: fall back to the English name
	}
	return result;
}

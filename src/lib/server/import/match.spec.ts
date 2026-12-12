import { describe, expect, it } from 'vitest';
import type { Searchable } from '../../search';
import { translateWithLlm } from './llm';
import { matchLine } from './match';
import { parseIngredient } from './parse';

const item = (id: number, name: string, aliases: string[] = []): Searchable => ({
	id,
	name,
	aliases,
	freq: 0,
	lastAddedAt: null
});
const catalog = [
	item(1, 'Uien'),
	item(2, 'Kippendijen'),
	item(3, 'Rijst'),
	item(4, 'Koriander'),
	item(5, 'Kokosmelk', ['coconut milk'])
];
const match = (line: string, translations = new Map<string, string>()) =>
	matchLine({ parsed: parseIngredient(line), translations, language: 'nl' }, catalog);

describe('matchLine', () => {
	it('keeps the pasted names for an English family', () => {
		const english = [item(1, 'Onions'), item(2, 'Chicken thighs')];
		const line = (text: string) =>
			matchLine(
				{ parsed: parseIngredient(text), translations: new Map(), language: 'en' },
				english
			);
		expect(line('2 onions')).toMatchObject({ status: 'known', item: { id: 1 } });
		expect(line('1 leek')).toMatchObject({ status: 'new', item: { name: 'Leek' } });
		expect(line('1 onion')).toMatchObject({ status: 'known', item: { id: 1 } });
		expect(line('1 red onion')).toMatchObject({
			status: 'choose',
			choices: [{ id: 1, name: 'Onions' }, { name: 'Red onion' }]
		});
	});

	it('finds known products by translation or alias (Bekend)', () => {
		expect(match('2 onions, finely chopped')).toMatchObject({
			status: 'known',
			item: { id: 1, name: 'Uien' },
			english: 'onions',
			qty: [{ value: 2, unit: null }]
		});
		expect(match('400ml can coconut milk')).toMatchObject({ status: 'known', item: { id: 5 } });
		expect(match('500g boneless chicken thighs').item).toEqual({ id: 2, name: 'Kippendijen' });
	});

	it('proposes a new product with the Dutch name (Nieuw)', () => {
		expect(match('2 tbsp garam masala')).toMatchObject({
			status: 'new',
			item: { name: 'Garam masala' }
		});
	});

	it('asks when an existing product is part of the name (Kies)', () => {
		expect(match('1 cup basmati rice')).toMatchObject({
			status: 'choose',
			item: null,
			choices: [{ id: 3, name: 'Rijst' }, { name: 'Basmatirijst' }],
			qty: [{ value: 200, unit: 'g' }],
			approximate: true
		});
	});

	it('uses LLM translations for unknown names, else keeps the English name', () => {
		expect(match('1 tsp sumac', new Map([['sumac', 'Sumak']])).item).toEqual({ name: 'Sumak' });
		expect(match('1 tsp sumac').item).toEqual({ name: 'Sumac' });
	});
});

describe('translateWithLlm', () => {
	const config = (reply: unknown, ok = true) => {
		const calls: { url: string; body: unknown; headers: unknown }[] = [];
		return {
			calls,
			cfg: {
				url: 'https://llm.example/v1/chat/completions',
				key: 'secret',
				model: 'small',
				fetch: ((url: string, init: RequestInit) => {
					calls.push({ url, body: JSON.parse(init.body as string), headers: init.headers });
					return Promise.resolve(new Response(JSON.stringify(reply), { status: ok ? 200 : 500 }));
				}) as unknown as typeof fetch
			}
		};
	};

	it('sends only the names and reads a JSON object back', async () => {
		const { cfg, calls } = config({
			choices: [{ message: { content: 'Sure! {"sumac": "Sumak", "za\'atar": "Za\'atar"}' } }]
		});
		const result = await translateWithLlm(['sumac', "za'atar"], cfg, 'nl');
		expect(Object.fromEntries(result)).toEqual({ sumac: 'Sumak', "za'atar": "Za'atar" });
		expect(calls).toHaveLength(1);
		const body = calls[0].body as { model: string; messages: { content: string }[] };
		expect(body.model).toBe('small');
		expect(body.messages[1].content).toBe('["sumac","za\'atar"]');
		expect(calls[0].headers).toMatchObject({ authorization: 'Bearer secret' });
	});

	it('fails quietly', async () => {
		expect((await translateWithLlm(['sumac'], config({}, false).cfg, 'nl')).size).toBe(0);
		expect(
			(
				await translateWithLlm(
					['sumac'],
					config({ choices: [{ message: { content: 'nope' } }] }).cfg,
					'nl'
				)
			).size
		).toBe(0);
		expect((await translateWithLlm([], config({}).cfg, 'nl')).size).toBe(0);
	});
});

/**
 * Match parsed ingredient lines to the household's products: Bekend / Nieuw / Kies.
 */
import { displayName, normalizeName } from '../../normalize';
import type { ImportLine } from '../../types';
import { createIndex, type Searchable } from '../../search';
import type { Locale } from '../../i18n/locales';
import { singular, translate } from './dictionary';
import type { ParsedIngredient } from './parse';

type Catalog = ReturnType<typeof createIndex<Searchable>>;

export interface MatchInput {
	parsed: ParsedIngredient;
	/** extra translations (LLM), by English name */
	translations: Map<string, string>;
	/** the family's language; the built-in dictionary only translates to Dutch */
	language: Locale;
}

/**
 * "Translated" is the name in the family's language: the dictionary's (Dutch families) or the
 * LLM's, else the name as pasted.
 * - an existing product whose name or alias is the pasted or translated name → known;
 * - a typo-level match on the translated name, or the same name give or take plurals ("lime" for
 *   "Limes") → known;
 * - an existing product contained in the translated name ("Rijst" in "Basmatirijst", "Onions" in
 *   "red onion") → choose
 *   between that product and a new one;
 * - otherwise → new, with the translated name (or the pasted one when untranslated).
 */
export function matchLine(
	{ parsed, translations, language }: MatchInput,
	items: Searchable[],
	index: Catalog = createIndex(items)
): ImportLine {
	const english = parsed.name;
	const dictionary = language === 'nl' ? translate(english)?.entry.nl : undefined;
	const translated = dictionary ?? translations.get(english) ?? null;
	const base = {
		source: parsed.source,
		english,
		qty: parsed.qty,
		approximate: parsed.approximate,
		optional: parsed.optional
	};

	const exact = index.exact(english) ?? (translated ? index.exact(translated) : undefined);
	if (exact) return { ...base, status: 'known', item: { id: exact.id, name: exact.name } };

	const target = translated ?? english;
	const top = index.search(target, 3)[0];
	if (top?.kind === 'typo') {
		return { ...base, status: 'known', item: { id: top.item.id, name: top.item.name } };
	}

	const t = singulars(target);
	const same = items.find((i) => [i.name, ...i.aliases].some((n) => singulars(n) === t));
	if (same) return { ...base, status: 'known', item: { id: same.id, name: same.name } };

	const newItem = { name: displayName(target) };
	const contained = items
		.map((i) => ({ i, n: singulars(i.name) }))
		.filter(({ n }) => n.length >= 4 && n !== t && (t.endsWith(n) || t.split(' ').includes(n)))
		.sort((a, b) => b.n.length - a.n.length)[0];
	if (contained) {
		return {
			...base,
			status: 'choose',
			item: null,
			choices: [{ id: contained.i.id, name: contained.i.name }, newItem]
		};
	}
	return { ...base, status: 'new', item: newItem };
}

/** A name with every word singular, to compare "Limes" with "lime". */
function singulars(name: string): string {
	return normalizeName(name).split(' ').map(singular).join(' ');
}

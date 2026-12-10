/**
 * Translated URLs. The route files keep their English names (`/recipes/[id]`); each language
 * has its own words for the first segment ("/recepten/12", "/recettes/12"). Every language's
 * words work on every device (the `reroute` hook in src/hooks.ts maps them back), so a link
 * shared from a Dutch phone opens on a French one, in French. Links are written in the device's
 * language by `href()` (#lib/href.ts).
 *
 * Only the family app and the public pages are translated: /login, /setup, /admin, /api, /mcp,
 * /oauth and /health stay fixed for agents, OAuth clients and the reverse proxy. Recipe names
 * in /public/<slug> are not translated, like product names.
 *
 * Pure (no $app imports): also used by the service worker and in tests.
 */
import type { Locale } from './i18n/locales.ts';

type Words = Record<Locale, string>;

/** canonical first segment (the route folder) → its word per language */
export const SEGMENTS: Record<string, Words> = {
	week: { nl: 'week', en: 'week', fr: 'semaine' },
	shop: { nl: 'winkel', en: 'shop', fr: 'magasin' },
	recipes: { nl: 'recepten', en: 'recipes', fr: 'recettes' },
	check: { nl: 'nakijken', en: 'check', fr: 'verifier' },
	products: { nl: 'producten', en: 'products', fr: 'produits' },
	cards: { nl: 'kaarten', en: 'cards', fr: 'cartes' },
	categories: { nl: 'categorieen', en: 'categories', fr: 'categories' },
	settings: { nl: 'instellingen', en: 'settings', fr: 'reglages' },
	connections: { nl: 'koppelingen', en: 'connections', fr: 'connexions' },
	public: { nl: 'gedeeld', en: 'public', fr: 'partage' },
	welcome: { nl: 'welkom', en: 'welcome', fr: 'bienvenue' },
	who: { nl: 'wie', en: 'who', fr: 'qui' }
};

/** second segments, per canonical first segment */
export const SUBSEGMENTS: Record<string, Record<string, Words>> = {
	recipes: { import: { nl: 'importeren', en: 'import', fr: 'importer' } }
};

/** any language's word (and the canonical one) → canonical */
function reverse(table: Record<string, Words>): Map<string, string> {
	const map = new Map<string, string>();
	for (const [canonical, words] of Object.entries(table)) {
		map.set(canonical, canonical);
		for (const word of Object.values(words)) map.set(word, canonical);
	}
	return map;
}

const FIRST = reverse(SEGMENTS);
const SECOND = new Map(Object.entries(SUBSEGMENTS).map(([first, subs]) => [first, reverse(subs)]));

/** "/recettes/12?x#y" → ["/recettes/12", "?x#y"] */
function splitPath(path: string): [string, string] {
	const at = path.search(/[?#]/);
	return at < 0 ? [path, ''] : [path.slice(0, at), path.slice(at)];
}

function mapPath(path: string, word: (canonical: string, sub?: string) => string): string {
	const [pathname, rest] = splitPath(path);
	const parts = pathname.split('/');
	const first = parts[1] !== undefined ? FIRST.get(parts[1]) : undefined;
	if (!first) return path;
	const second = parts[2] !== undefined ? SECOND.get(first)?.get(parts[2]) : undefined;
	parts[1] = word(first);
	if (second) parts[2] = word(first, second);
	return parts.join('/') + rest;
}

/** A path in any language → the route's own path ("/recepten/importeren" → "/recipes/import"). */
export function canonicalPath(path: string): string {
	return mapPath(path, (first, sub) => sub ?? first);
}

/** A path (canonical or any language) in `locale`'s words. */
export function localizePath(path: string, locale: Locale): string {
	return mapPath(path, (first, sub) =>
		sub ? SUBSEGMENTS[first][sub][locale] : SEGMENTS[first][locale]
	);
}

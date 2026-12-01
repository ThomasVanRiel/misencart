/**
 * Canonical form of a product name or alias for matching:
 * lowercase, accents stripped, whitespace trimmed and collapsed.
 * Shared by server (unique keys) and client (fuzzy search).
 */
export function normalizeName(name: string): string {
	return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** How a newly typed product name is stored and shown: "tomaaten " → "Tomaaten". */
export function displayName(name: string): string {
	const trimmed = name.replace(/\s+/g, ' ').trim();
	return trimmed.charAt(0).toLocaleUpperCase('nl') + trimmed.slice(1);
}

/** Kebab case without accents: "Ëlla & Co" → "ella-co"; `fallback` when nothing is left. */
export function slugify(name: string, fallback = 'gezin', max = 40): string {
	return (
		normalizeName(name)
			.replace(/[^a-z0-9]+/g, '-')
			.slice(0, max)
			.replace(/^-+|-+$/g, '') || fallback
	);
}

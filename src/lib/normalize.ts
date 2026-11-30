/**
 * Canonical form of a product name or alias for matching:
 * lowercase, accents stripped, whitespace trimmed and collapsed.
 * Shared by server (unique keys) and client (fuzzy search).
 */
export function normalizeName(name: string): string {
	return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

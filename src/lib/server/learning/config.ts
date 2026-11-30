/**
 * Constants for the learning algorithms (see docs/DATA_MODEL.md).
 * Algorithms land in later milestones; this file is the single place for their thresholds.
 */

/**
 * Cold start for "Wellicht in huis": pantry staples that start as `have` on the check screen
 * until enough decisions exist. Also seeded as products on first run.
 */
export const COLD_START_STAPLES = [
	'Zout',
	'Peper',
	'Olijfolie',
	'Zonnebloemolie',
	'Bloem',
	'Suiker',
	'Rijst',
	'Pasta',
	'Azijn',
	'Sojasaus',
	'Mosterd',
	'Bouillonblokjes',
	'Paprikapoeder',
	'Komijn',
	'Oregano',
	'Kerriepoeder',
	'Bakpoeder'
] as const;

/**
 * Alias learning from search picks (DATA_MODEL.md "Search and aliases").
 * A query becomes an alias of the picked product after this many picks...
 */
export const ALIAS_PICKS_NEEDED = 2;
/** ...or after a single pick when the person explicitly confirmed it ("Bedoel je …?"). */
export const ALIAS_PICKS_NEEDED_CONFIRMED = 1;
/** Shorter queries are too ambiguous to become aliases. */
export const ALIAS_MIN_LENGTH = 3;

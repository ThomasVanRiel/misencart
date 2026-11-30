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

/**
 * Constants for the learning algorithms (see docs/DATA_MODEL.md).
 * This file is the single place for their thresholds.
 */
import type { Locale } from '../../i18n/locales';

/**
 * Cold start for "Probably at home": pantry staples that start as `have` on the check screen
 * until enough decisions exist (in any language). A new family gets its own language's names
 * as products.
 */
export const COLD_START_STAPLES = {
	en: [
		'Salt',
		'Pepper',
		'Olive oil',
		'Sunflower oil',
		'Flour',
		'Sugar',
		'Rice',
		'Pasta',
		'Vinegar',
		'Soy sauce',
		'Mustard',
		'Stock cubes',
		'Paprika',
		'Cumin',
		'Oregano',
		'Curry powder',
		'Baking powder'
	],
	nl: [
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
	],
	fr: [
		'Sel',
		'Poivre',
		"Huile d'olive",
		'Huile de tournesol',
		'Farine',
		'Sucre',
		'Riz',
		'Pâtes',
		'Vinaigre',
		'Sauce soja',
		'Moutarde',
		'Cubes de bouillon',
		'Paprika en poudre',
		'Cumin',
		'Origan',
		'Curry en poudre',
		'Levure chimique'
	]
} as const satisfies Record<Locale, readonly string[]>;

/**
 * Alias learning from search picks (DATA_MODEL.md "Search and aliases").
 * A query becomes an alias of the picked product after this many picks...
 */
export const ALIAS_PICKS_NEEDED = 2;
/** ...or after a single pick when the person explicitly confirmed it ("Bedoel je …?"). */
export const ALIAS_PICKS_NEEDED_CONFIRMED = 1;
/** Shorter queries are too ambiguous to become aliases. */
export const ALIAS_MIN_LENGTH = 3;

/** "Wellicht in huis": look at this many of the latest check decisions per product... */
export const SKIP_WINDOW = 10;
/** ...needing at least this many before trusting the rate (otherwise cold start rules apply)... */
export const SKIP_MIN_DECISIONS = 3;
/** ...and start unticked when at least this share was "have". */
export const SKIP_RATE_THRESHOLD = 0.6;

/** Regulars: share of the last REGULAR_WEEKS weeks with a purchase on that list. */
export const REGULAR_WEEKS = 8;
export const REGULAR_THRESHOLD = 0.6;
/** Chips shown at most on Lijst. */
export const REGULAR_MAX_CHIPS = 6;

/** Walking order (DATA_MODEL.md "Walking order"). */
export const ORDER_ALPHA = 0.35;
/** A trip is batch-ticked (ignored for ordering) when more than this share of ticks... */
export const BATCH_SHARE = 0.5;
/** ...falls within one window of this length. */
export const BATCH_WINDOW_MS = 60_000;
/** Trips with fewer ticks teach nothing about order. */
export const MIN_TRIP_TICKS = 3;
/** An inter-tick gap longer than this multiple of the trip's median gap marks a boundary. */
export const GAP_FACTOR = 2.5;
/** Show a separator before an item when its boundary score is at least this. */
export const GAP_THRESHOLD = 0.5;
/** A trip ends by itself after this long without ticks. */
export const TRIP_IDLE_MS = 60 * 60_000;

/**
 * "Was je in …?" (DATA_MODEL.md "Which shop"): a trip's tick order is compared with each shop's
 * walking order over the products both have placed, needing at least this many...
 */
export const SHOP_FIT_MIN_COMMON = 8;
/** ...and asks only when the chosen shop fits worse than this (rank correlation)... */
export const SHOP_FIT_BAD = 0.3;
/** ...while another fits at least this well... */
export const SHOP_FIT_GOOD = 0.6;
/** ...and by at least this much more. */
export const SHOP_FIT_MARGIN = 0.4;

/**
 * "Al even niet gemaakt" (DATA_MODEL.md "Meal suggestions"). Never anything made in the last
 * SUGGEST_MIN_DAYS...
 */
export const SUGGEST_MIN_DAYS = 14;
/** ...without a rhythm of its own, suggested once last made at least this many weeks ago... */
export const SUGGEST_AFTER_WEEKS = 3;
/** ...with one (median gap over at least SUGGEST_RHYTHM_MADE dates), once this many gaps late... */
export const SUGGEST_OVERDUE = 1.5;
export const SUGGEST_RHYTHM_MADE = 3;
/** ...and, either way, when made within this many days of today's date in an earlier year. */
export const SEASON_WINDOW_DAYS = 21;
/** "This time last year" means at least this long ago. */
export const SEASON_MIN_AGE_DAYS = 300;
/** Ranking: how late against its rhythm (capped), weeks/SUGGEST_AFTER_WEEKS without one (capped lower), plus a season bonus. */
export const SUGGEST_LATE_CAP = 4;
export const SUGGEST_PLAIN_CAP = 1.5;
export const SUGGEST_SEASON_BONUS = 2;
/** ...showing at most this many chips. */
export const SUGGEST_MAX = 5;

/** Leftover hint: other recipes using a fresh product bought for a meal; not one made in the last this many days. */
export const OVERLAP_MIN_DAYS = 7;

/** Usual amount: most frequent amount in the last USUAL_WINDOW purchases... */
export const USUAL_WINDOW = 10;
/** ...bought with that amount at least this often. */
export const USUAL_MIN_COUNT = 2;

/** Recipe history: "meestal op vrijdag" looks at the dates it was made in the last HABIT_DAYS... */
export const HABIT_DAYS = 365;
/** ...needs at least this many of them... */
export const HABIT_MIN_MADE = 3;
/** ...and one weekday holding at least this share. */
export const HABIT_SHARE = 0.5;

/** "Nog niets uit Zuivel": a category counts as usual on a list when it was bought on at least MISSING_SHARE... */
export const MISSING_SHARE = 0.6;
/** ...of the last MISSING_TRIPS trips on that list... */
export const MISSING_TRIPS = 6;
/** ...needing at least MISSING_MIN_TRIPS of them (cold start: no hint)... */
export const MISSING_MIN_TRIPS = 3;
/** ...where a trip with fewer ticks than this is a top-up and doesn't count... */
export const MISSING_MIN_TICKS = 4;
/** ...naming at most this many. */
export const MISSING_MAX = 3;

/**
 * "Al even niet gemaakt" (DATA_MODEL.md "Meal suggestions"): which recipes to suggest, each with
 * the reason in a few words. Pure; the week view gathers the dates.
 */
import { daysBetween, type IsoDate } from '../../week';
import {
	SEASON_MIN_AGE_DAYS,
	SEASON_WINDOW_DAYS,
	SUGGEST_AFTER_WEEKS,
	SUGGEST_LATE_CAP,
	SUGGEST_MAX,
	SUGGEST_MIN_DAYS,
	SUGGEST_OVERDUE,
	SUGGEST_PLAIN_CAP,
	SUGGEST_RHYTHM_MADE,
	SUGGEST_SEASON_BONUS
} from './config';
import { usualWeekday } from './habit';

export type SuggestReason =
	/** made around this time of year before */
	| { kind: 'season' }
	/** late against its own rhythm: usually every `every` weeks */
	| { kind: 'rhythm'; every: number }
	/** no rhythm known: just a while ago */
	| { kind: 'weeks' };

export interface Suggestion {
	recipeId: number;
	name: string;
	/** weeks since it was last made */
	weeks: number;
	reason: SuggestReason;
	/** the weekday it's usually made on (0 = Sunday), to plan it there when free */
	usualDay: number | null;
}

export interface MadeHistory {
	recipeId: number;
	name: string;
	/** days it was made, any order */
	made: IsoDate[];
}

const median = (xs: number[]) => {
	const s = [...xs].sort((a, b) => a - b);
	const mid = s.length >> 1;
	return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Median days between consecutive made dates; null with fewer than SUGGEST_RHYTHM_MADE dates. */
export function rhythmDays(made: IsoDate[]): number | null {
	const days = [...new Set(made)].sort();
	if (days.length < SUGGEST_RHYTHM_MADE) return null;
	const gaps = days.slice(1).map((d, i) => daysBetween(days[i], d));
	return Math.max(1, median(gaps));
}

/** Days between two dates' places in the year, ignoring the year (wraps around New Year). */
function yearDistance(a: IsoDate, b: IsoDate): number {
	const dayOfYear = (d: IsoDate) => daysBetween(`${d.slice(0, 4)}-01-01`, d);
	const diff = Math.abs(dayOfYear(a) - dayOfYear(b));
	return Math.min(diff, 365 - diff);
}

/** Made within SEASON_WINDOW_DAYS of today's date in an earlier year. */
export function inSeason(made: IsoDate[], today: IsoDate): boolean {
	return made.some(
		(d) =>
			daysBetween(d, today) >= SEASON_MIN_AGE_DAYS && yearDistance(d, today) <= SEASON_WINDOW_DAYS
	);
}

/**
 * Recipes to suggest, best first. Never one made in the last SUGGEST_MIN_DAYS or in `exclude`
 * (planned already). A recipe with a rhythm comes up once it's SUGGEST_OVERDUE gaps late; one
 * without, after SUGGEST_AFTER_WEEKS weeks; either one when it's in season.
 */
export function suggestMeals(
	recipes: MadeHistory[],
	today: IsoDate,
	exclude: ReadonlySet<number> = new Set()
): Suggestion[] {
	const out: (Suggestion & { score: number; days: number })[] = [];
	for (const r of recipes) {
		if (exclude.has(r.recipeId)) continue;
		const past = r.made.filter((d) => daysBetween(d, today) >= 0);
		if (!past.length) continue;
		const last = past.reduce((a, b) => (a > b ? a : b));
		const days = daysBetween(last, today);
		if (days < SUGGEST_MIN_DAYS) continue;

		const rhythm = rhythmDays(past);
		const season = inSeason(past, today);
		const late = rhythm !== null && days >= rhythm * SUGGEST_OVERDUE;
		const plain = rhythm === null && days >= SUGGEST_AFTER_WEEKS * 7;
		if (!season && !late && !plain) continue;

		const score =
			(rhythm !== null
				? Math.min(days / rhythm, SUGGEST_LATE_CAP)
				: Math.min(days / (SUGGEST_AFTER_WEEKS * 7), SUGGEST_PLAIN_CAP)) +
			(season ? SUGGEST_SEASON_BONUS : 0);
		out.push({
			recipeId: r.recipeId,
			name: r.name,
			weeks: Math.floor(days / 7),
			reason: season
				? { kind: 'season' }
				: late
					? { kind: 'rhythm', every: Math.max(1, Math.round(rhythm / 7)) }
					: { kind: 'weeks' },
			usualDay: usualWeekday(past, today),
			score,
			days
		});
	}
	return out
		.sort((a, b) => b.score - a.score || b.days - a.days || a.name.localeCompare(b.name, 'nl'))
		.slice(0, SUGGEST_MAX)
		.map((s) => ({
			recipeId: s.recipeId,
			name: s.name,
			weeks: s.weeks,
			reason: s.reason,
			usualDay: s.usualDay
		}));
}

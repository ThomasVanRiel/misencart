/**
 * Week arithmetic on local calendar dates ("YYYY-MM-DD"). Weeks start on Monday.
 * Dates are plain strings so they compare and sort as text and never shift with time zones.
 */

import { t } from './i18n/index.ts';

export type IsoDate = string;

export function toIsoDate(d: Date): IsoDate {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

/** Noon avoids DST edge cases when doing day arithmetic. */
export function fromIsoDate(date: IsoDate): Date {
	const [y, m, d] = date.split('-').map(Number);
	return new Date(y, m - 1, d, 12);
}

export function isIsoDate(value: unknown): value is IsoDate {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	return toIsoDate(fromIsoDate(value)) === value;
}

export function addDays(date: IsoDate, n: number): IsoDate {
	const d = fromIsoDate(date);
	d.setDate(d.getDate() + n);
	return toIsoDate(d);
}

/** Monday of the week containing `date`. */
export function mondayOf(date: IsoDate): IsoDate {
	const weekday = (fromIsoDate(date).getDay() + 6) % 7; // Mon = 0
	return addDays(date, -weekday);
}

export function weekDays(monday: IsoDate): IsoDate[] {
	return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** ISO 8601 week number. */
export function isoWeek(date: IsoDate): number {
	const d = fromIsoDate(date);
	const thursday = new Date(d);
	thursday.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
	const firstThursday = new Date(thursday.getFullYear(), 0, 4, 12);
	firstThursday.setDate(firstThursday.getDate() + 3 - ((firstThursday.getDay() + 6) % 7));
	return 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}

/** Whole days from `a` to `b` (b − a). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
	return Math.round((fromIsoDate(b).getTime() - fromIsoDate(a).getTime()) / 86_400_000);
}

export const dayShort = (date: IsoDate) => t.dates.dayShort[fromIsoDate(date).getDay()];
export const dayLong = (date: IsoDate) => t.dates.dayLong[fromIsoDate(date).getDay()];
/** "1/12" */
export const dayMonth = (date: IsoDate) => {
	const d = fromIsoDate(date);
	return `${d.getDate()}/${d.getMonth() + 1}`;
};
/** "12 dec" */
export const dayMonthName = (date: IsoDate) => {
	const d = fromIsoDate(date);
	return `${d.getDate()} ${t.dates.months[d.getMonth()]}`;
};
/**
 * A date seen from `today`: the short weekday ("vr") within a week either way, else the date
 * ("19 dec"), since a weekday a week or more away is ambiguous.
 */
export const dayOrDate = (date: IsoDate, today: IsoDate) =>
	Math.abs(daysBetween(today, date)) < 7 ? dayShort(date) : dayMonthName(date);
/** "30 nov – 6 dec" */
export function weekRange(monday: IsoDate): string {
	const a = fromIsoDate(monday);
	const b = fromIsoDate(addDays(monday, 6));
	const months = t.dates.months;
	return `${a.getDate()} ${months[a.getMonth()]} – ${b.getDate()} ${months[b.getMonth()]}`;
}

/**
 * The day to plan a suggestion on: its usual weekday when that's still ahead this week and free,
 * else `fallback` (the first free day).
 */
export function planDay(
	usualDay: number | null,
	days: { date: IsoDate; free: boolean }[],
	today: IsoDate,
	fallback: IsoDate
): IsoDate {
	if (usualDay === null) return fallback;
	const match = days.find(
		(d) => d.date >= today && d.free && fromIsoDate(d.date).getDay() === usualDay
	);
	return match?.date ?? fallback;
}

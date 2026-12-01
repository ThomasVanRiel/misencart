import { daysBetween, fromIsoDate, type IsoDate } from '../../week';
import { HABIT_DAYS, HABIT_MIN_MADE, HABIT_SHARE } from './config';

/**
 * The weekday a recipe is usually made on (0 = Sunday, like Date.getDay()), from the dates it
 * was made: only the last HABIT_DAYS count, at least HABIT_MIN_MADE of them, and one weekday
 * must hold HABIT_SHARE of those. Null when there's no clear habit.
 */
export function usualWeekday(made: IsoDate[], today: IsoDate): number | null {
	const recent = made.filter((d) => {
		const age = daysBetween(d, today);
		return age >= 0 && age < HABIT_DAYS;
	});
	if (recent.length < HABIT_MIN_MADE) return null;
	const counts = new Array<number>(7).fill(0);
	for (const d of recent) counts[fromIsoDate(d).getDay()]++;
	const top = Math.max(...counts);
	// a tie for the top can't be a habit
	if (counts.filter((c) => c === top).length > 1) return null;
	return top / recent.length >= HABIT_SHARE ? counts.indexOf(top) : null;
}

import { nl } from './i18n/nl';
import { formatNumber, type Qty } from './quantity';

const DAY = 86_400_000;

/** "vandaag", "gisteren", "3 dagen geleden", "2 weken geleden", "4 maanden geleden". */
export function relativeTime(iso: string, now = new Date()): string {
	const then = new Date(iso);
	const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	const days = Math.round((startOf(now) - startOf(then)) / DAY);
	if (days <= 0) return nl.time.today;
	if (days === 1) return nl.time.yesterday;
	if (days < 14) return nl.time.daysAgo(days);
	if (days < 60) return nl.time.weeksAgo(Math.floor(days / 7));
	return nl.time.monthsAgo(Math.floor(days / 30));
}

/** Quantity as editable text: "2", "600 g + 1 pak". */
export function qtyToText(qty: Qty): string {
	return qty
		.map((p) => (p.unit ? `${formatNumber(p.value)} ${p.unit}` : formatNumber(p.value)))
		.join(' + ');
}

/** Split a name into highlighted and plain segments. */
export function segments(
	text: string,
	ranges: [number, number][]
): { text: string; hit: boolean }[] {
	const out: { text: string; hit: boolean }[] = [];
	let at = 0;
	for (const [start, end] of ranges) {
		if (start > at) out.push({ text: text.slice(at, start), hit: false });
		out.push({ text: text.slice(start, end), hit: true });
		at = end;
	}
	if (at < text.length) out.push({ text: text.slice(at), hit: false });
	return out;
}

const WEEKDAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];

/** "ma", "di", … in local time. */
export function shortWeekday(iso: string): string {
	return WEEKDAYS[new Date(iso).getDay()];
}

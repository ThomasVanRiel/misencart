/**
 * A small markdown subset for the family's note on the week menu, styled as it is typed: the
 * marks stay in the text (shown faint), so every line splits into segments that together are
 * exactly that line. The page builds elements from them: never HTML from the text.
 *
 * Lines: `# heading`, `- item` / `* item` / `• item`, `1. item`, `- [ ] to-do` / `- [x] done`,
 * `---` (a rule). Inline: `**bold**`, `*italic*` / `_italic_`, `~~struck~~`,
 * `[text](https://…)` and bare http(s) links.
 */

export type Style = 'b' | 'i' | 's' | 'link' | 'mark' | 'bullet' | 'task';

export interface Segment {
	text: string;
	styles: Style[];
	/** a link's target (http or https only) */
	href?: string;
}

export interface NoteLine {
	kind: 'p' | 'h' | 'li' | 'hr';
	/** list items: 0 at the left, one more per two spaces (or a tab) of indent */
	depth: number;
	/** null: not a to-do; else whether it is ticked */
	done: boolean | null;
	segments: Segment[];
}

const HEADING = /^(\s*#{1,6}\s+)(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const ITEM = /^(\s*)([-*•]|\d{1,4}[.)])(\s+)(\[[ xX]\](?:\s+|$))?(.*)$/;

export function noteLines(source: string): string[] {
	return source.replace(/\r\n?/g, '\n').split('\n');
}

export function styleLine(line: string): NoteLine {
	if (RULE.test(line)) return { kind: 'hr', depth: 0, done: null, segments: [mark(line)] };
	const heading = HEADING.exec(line);
	if (heading)
		return {
			kind: 'h',
			depth: 0,
			done: null,
			segments: [mark(heading[1]), ...styleInline(heading[2])]
		};
	const item = ITEM.exec(line);
	if (item) {
		const [, indent, bullet, space, task, rest] = item;
		const done = task ? task[1] !== ' ' : null;
		return {
			kind: 'li',
			depth: Math.min(3, Math.floor(indent.replace(/\t/g, '  ').length / 2)),
			done,
			segments: [
				...(indent ? [{ text: indent, styles: [] }] : []),
				{ text: bullet + space, styles: ['bullet'] },
				...(task ? [{ text: task, styles: ['task' as const] }] : []),
				...styleInline(rest, done ? ['s'] : [])
			]
		};
	}
	return { kind: 'p', depth: 0, done: null, segments: styleInline(line) };
}

const mark = (text: string, styles: Style[] = []): Segment => ({
	text,
	styles: [...styles, 'mark']
});

const LINK = /^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/i;
const URL_START = /^https?:\/\/[^\s<>]+/i;
const WORD = /[\p{L}\p{N}]/u;

export function styleInline(text: string, styles: Style[] = []): Segment[] {
	const out: Segment[] = [];
	let plain = '';
	const flush = () => {
		if (plain) out.push({ text: plain, styles });
		plain = '';
	};
	let i = 0;
	while (i < text.length) {
		const rest = text.slice(i);
		const link = LINK.exec(rest);
		if (link) {
			flush();
			const href = link[2];
			out.push(mark('[', styles));
			for (const s of styleInline(link[1], [...styles, 'link'])) out.push({ ...s, href });
			out.push(mark(`](${href})`, styles));
			i += link[0].length;
			continue;
		}
		const url = !WORD.test(text[i - 1] ?? '') && URL_START.exec(rest);
		if (url) {
			// "(see https://x.be/a)." : the closing punctuation isn't part of the link
			const href = url[0].replace(/[.,;:!?)'"]+$/, '');
			flush();
			out.push({ text: href, styles: [...styles, 'link'], href });
			i += href.length;
			continue;
		}
		const span = emphasis(text, i);
		if (span) {
			flush();
			const marks = text.slice(i, span.from);
			out.push(mark(marks, styles));
			out.push(...styleInline(text.slice(span.from, span.to), [...styles, span.style]));
			out.push(mark(marks, styles));
			i = span.to + marks.length;
			continue;
		}
		plain += text[i];
		i++;
	}
	flush();
	return out;
}

/** `**b**`, `__b__`, `~~s~~`, `*i*`, `_i_` starting at `i`, if it closes on the same line. */
function emphasis(text: string, i: number): { style: Style; from: number; to: number } | null {
	for (const [marks, style] of [
		['**', 'b'],
		['__', 'b'],
		['~~', 's'],
		['*', 'i'],
		['_', 'i']
	] as const) {
		if (!text.startsWith(marks, i)) continue;
		const from = i + marks.length;
		// the text right inside the marks can't be a space: "2 * 3 * 4" stays as it is
		if (!text[from] || /\s/.test(text[from])) continue;
		// "_" inside a word (snake_case) is no mark
		if (marks[0] === '_' && WORD.test(text[i - 1] ?? '')) continue;
		let to = text.indexOf(marks, from + 1);
		while (to !== -1) {
			const closes =
				!/\s/.test(text[to - 1]) &&
				// "**" never closes a "*", nor the reverse
				text[to + marks.length] !== marks[0] &&
				!(marks[0] === '_' && WORD.test(text[to + marks.length] ?? ''));
			if (closes) return { style, from, to };
			to = text.indexOf(marks, to + 1);
		}
	}
	return null;
}

/** Tick or untick the to-do on `line`; any other line leaves the text as it is. */
export function toggleTask(source: string, line: number): string {
	const lines = noteLines(source);
	const match = /^(\s*(?:[-*•]|\d{1,4}[.)])\s+\[)( |x|X)(\])/.exec(lines[line] ?? '');
	if (!match) return source;
	lines[line] =
		match[1] + (match[2] === ' ' ? 'x' : ' ') + match[3] + lines[line].slice(match[0].length);
	return lines.join('\n');
}

/**
 * A toolbar button: wrap the selection in `marks` ("**"), or put them around the cursor. Returns
 * the new text and selection.
 */
export function wrapSelection(
	text: string,
	start: number,
	end: number,
	marks: string
): { text: string; start: number; end: number } {
	const before = text.slice(0, start);
	const after = text.slice(end);
	// already wrapped: unwrap
	if (before.endsWith(marks) && after.startsWith(marks) && start !== end)
		return {
			text: before.slice(0, -marks.length) + text.slice(start, end) + after.slice(marks.length),
			start: start - marks.length,
			end: end - marks.length
		};
	return {
		text: before + marks + text.slice(start, end) + marks + after,
		start: start + marks.length,
		end: end + marks.length
	};
}

/**
 * A toolbar button: start every selected line with `prefix` ("- ", "- [ ] ", "# "), replacing
 * another list or heading mark there; when all of them have it already, take it off.
 */
export function prefixLines(
	text: string,
	start: number,
	end: number,
	prefix: string
): { text: string; start: number; end: number } {
	const lines = noteLines(text);
	const LEAD = /^(\s*)((?:[-*•]|\d{1,4}[.)])\s+(?:\[[ xX]\]\s+)?|#{1,6}\s+)?/;
	let at = 0;
	const picked: number[] = [];
	lines.forEach((line, n) => {
		const lineEnd = at + line.length;
		if (lineEnd >= start && at <= end) picked.push(n);
		at = lineEnd + 1;
	});
	const has = (line: string) => {
		const lead = LEAD.exec(line)![2] ?? '';
		return lead.replace(/\[[xX]\]/, '[ ]') === prefix;
	};
	const off = picked.every((n) => has(lines[n]));
	let shiftStart = 0;
	let shiftEnd = 0;
	at = 0;
	lines.forEach((line, n) => {
		const lineStart = at;
		at += line.length + 1;
		if (!picked.includes(n)) return;
		const [lead, indent, old = ''] = LEAD.exec(line)!;
		const next = indent + (off ? '' : prefix) + line.slice(lead.length);
		const delta = next.length - line.length;
		// the cursor moves with the text after the mark, never into a removed mark
		const shift = (pos: number) =>
			pos >= lineStart + indent.length + old.length
				? delta
				: pos > lineStart + indent.length
					? -(pos - lineStart - indent.length)
					: 0;
		if (lineStart <= start) shiftStart += shift(start);
		if (lineStart <= end) shiftEnd += shift(end);
		lines[n] = next;
	});
	return { text: lines.join('\n'), start: start + shiftStart, end: end + shiftEnd };
}

/**
 * Enter: a new line that carries on a list ("- ", the next number, a new "- [ ] "); on an item
 * with nothing after its mark the mark comes off instead, ending the list.
 */
export function newLine(text: string, start: number, end: number): { text: string; at: number } {
	const lineStart = text.lastIndexOf('\n', start - 1) + 1;
	const line = text.slice(lineStart, start);
	const item = end === start && /^(\s*)([-*•]|(\d{1,4})([.)]))(\s+)(\[[ xX]\]\s+)?/.exec(line);
	if (!item) return { text: `${text.slice(0, start)}\n${text.slice(end)}`, at: start + 1 };
	const lineEnd = text.indexOf('\n', start);
	if (
		line.length === item[0].length &&
		!text.slice(start, lineEnd < 0 ? undefined : lineEnd).trim()
	)
		// "- " and nothing else: end the list
		return { text: text.slice(0, lineStart) + text.slice(start), at: lineStart };
	const [, indent, bullet, number, dot, space, task] = item;
	const mark =
		indent + (number ? `${Number(number) + 1}${dot}` : bullet) + space + (task ? '[ ] ' : '');
	return {
		text: `${text.slice(0, start)}\n${mark}${text.slice(end)}`,
		at: start + 1 + mark.length
	};
}

import { describe, expect, it } from 'vitest';
import {
	newLine,
	prefixLines,
	styleInline,
	styleLine,
	toggleTask,
	wrapSelection
} from './markdown';

const joined = (line: string) =>
	styleLine(line)
		.segments.map((s) => s.text)
		.join('');

describe('styleInline', () => {
	it('styles bold, italic and struck text, keeping the marks', () => {
		expect(styleInline('**Party** on *Sat*')).toEqual([
			{ text: '**', styles: ['mark'] },
			{ text: 'Party', styles: ['b'] },
			{ text: '**', styles: ['mark'] },
			{ text: ' on ', styles: [] },
			{ text: '*', styles: ['mark'] },
			{ text: 'Sat', styles: ['i'] },
			{ text: '*', styles: ['mark'] }
		]);
		expect(styleInline('~~big _x_~~')).toContainEqual({ text: 'x', styles: ['s', 'i'] });
	});

	it('leaves marks that do not wrap anything as text', () => {
		expect(styleInline('2 * 3 * 4')).toEqual([{ text: '2 * 3 * 4', styles: [] }]);
		expect(styleInline('**open')).toEqual([{ text: '**open', styles: [] }]);
		expect(styleInline('a_b_c and snake_case')).toEqual([
			{ text: 'a_b_c and snake_case', styles: [] }
		]);
	});

	it('links http(s) only, bare or with a text', () => {
		const href = 'https://example.com/a?b=1';
		expect(styleInline(`[recipe](${href})`)).toEqual([
			{ text: '[', styles: ['mark'] },
			{ text: 'recipe', styles: ['link'], href },
			{ text: `](${href})`, styles: ['mark'] }
		]);
		expect(styleInline('see https://example.com/x.')).toEqual([
			{ text: 'see ', styles: [] },
			{ text: 'https://example.com/x', styles: ['link'], href: 'https://example.com/x' },
			{ text: '.', styles: [] }
		]);
		expect(styleInline('[x](javascript:alert(1))').some((s) => s.href)).toBe(false);
	});
});

describe('styleLine', () => {
	it('keeps every character of the line', () => {
		for (const line of [
			'# Christmas **party**',
			'  - [x] invite *Grandma*',
			'12. cook',
			'- - -',
			'plain <b>text</b>',
			'',
			'- [ ]'
		])
			expect(joined(line)).toBe(line);
	});

	it('tells headings, list items, to-dos and rules apart', () => {
		expect(styleLine('# Party')).toMatchObject({ kind: 'h' });
		expect(styleLine('---')).toMatchObject({ kind: 'hr' });
		expect(styleLine('- soup')).toMatchObject({ kind: 'li', depth: 0, done: null });
		expect(styleLine('    * soup')).toMatchObject({ kind: 'li', depth: 2 });
		expect(styleLine('1. buy')).toMatchObject({ kind: 'li', done: null });
		expect(styleLine('- [ ] choose a meal')).toMatchObject({ kind: 'li', done: false });
		expect(styleLine('- [X] cake')).toMatchObject({ done: true });
		expect(styleLine('**bold** line')).toMatchObject({ kind: 'p' });
		expect(styleLine('-no space')).toMatchObject({ kind: 'p' });
	});

	it('strikes a ticked to-do through', () => {
		expect(styleLine('- [x] cake').segments.at(-1)).toEqual({ text: 'cake', styles: ['s'] });
	});
});

describe('toggleTask', () => {
	it('ticks and unticks the to-do on a line, keeping its indent', () => {
		const note = 'Party\n- [ ] cake\n  - [x] candles';
		expect(toggleTask(note, 1)).toBe('Party\n- [x] cake\n  - [x] candles');
		expect(toggleTask(note, 2)).toBe('Party\n- [ ] cake\n  - [ ] candles');
	});

	it('leaves other lines alone', () => {
		expect(toggleTask('Party\n- cake', 0)).toBe('Party\n- cake');
		expect(toggleTask('Party\n- cake', 1)).toBe('Party\n- cake');
		expect(toggleTask('Party', 5)).toBe('Party');
	});
});

describe('toolbar', () => {
	it('wraps the selection, or puts marks around the cursor', () => {
		expect(wrapSelection('a big party', 2, 5, '**')).toEqual({
			text: 'a **big** party',
			start: 4,
			end: 7
		});
		expect(wrapSelection('ab', 1, 1, '*')).toEqual({ text: 'a**b', start: 2, end: 2 });
		expect(wrapSelection('a **big** party', 4, 7, '**')).toEqual({
			text: 'a big party',
			start: 2,
			end: 5
		});
	});

	it('starts the selected lines with a list or heading mark, or takes it off', () => {
		expect(prefixLines('cake\ncandles', 0, 8, '- [ ] ')).toEqual({
			text: '- [ ] cake\n- [ ] candles',
			start: 6,
			end: 20
		});
		// another mark is replaced
		expect(prefixLines('- cake', 6, 6, '# ').text).toBe('# cake');
		// a ticked to-do counts as one: the mark comes off
		expect(prefixLines('- [x] cake', 10, 10, '- [ ] ')).toEqual({
			text: 'cake',
			start: 4,
			end: 4
		});
		// only the cursor's line
		expect(prefixLines('a\nb\nc', 2, 2, '- ').text).toBe('a\n- b\nc');
	});
});

describe('newLine', () => {
	it('carries a list on to the next line', () => {
		expect(newLine('- cake', 6, 6)).toEqual({ text: '- cake\n- ', at: 9 });
		expect(newLine('  - [x] cake', 12, 12)).toEqual({ text: '  - [x] cake\n  - [ ] ', at: 21 });
		expect(newLine('9. cook', 7, 7)).toEqual({ text: '9. cook\n10. ', at: 12 });
		// in the middle of an item, the rest moves to the new one
		expect(newLine('- cake candles', 7, 7)).toEqual({ text: '- cake \n- candles', at: 10 });
	});

	it('ends the list on an empty item', () => {
		expect(newLine('- cake\n- ', 9, 9)).toEqual({ text: '- cake\n', at: 7 });
		expect(newLine('- [ ] ', 6, 6)).toEqual({ text: '', at: 0 });
	});

	it('is a plain new line elsewhere', () => {
		expect(newLine('Party', 5, 5)).toEqual({ text: 'Party\n', at: 6 });
		expect(newLine('Party time', 2, 5)).toEqual({ text: 'Pa\n time', at: 3 });
	});
});

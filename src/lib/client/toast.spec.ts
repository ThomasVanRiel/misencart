import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_UNDO, toasts } from './toast.svelte.ts';

const undo = (log: string[], name: string) => ({
	label: 'Ongedaan',
	undo: true,
	run: () => log.push(name)
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	toasts.dismiss();
	vi.useRealTimers();
});

describe('toasts', () => {
	it('undoes several actions newest first', () => {
		const log: string[] = [];
		toasts.show('Melk verwijderd', undo(log, 'melk'));
		toasts.show('Brood verwijderd', undo(log, 'brood'));
		expect(toasts.current?.message).toBe('Brood verwijderd');
		toasts.act();
		expect(toasts.current?.message).toBe('Melk verwijderd');
		toasts.act();
		expect(log).toEqual(['brood', 'melk']);
		expect(toasts.current).toBeNull();
	});

	it('gives the earlier toast a fresh timer, and forgets everything on timeout', () => {
		const log: string[] = [];
		toasts.show('Melk verwijderd', undo(log, 'melk'));
		vi.advanceTimersByTime(4_000);
		toasts.show('Brood verwijderd', undo(log, 'brood'));
		toasts.act();
		vi.advanceTimersByTime(4_000);
		expect(toasts.current?.message).toBe('Melk verwijderd');
		vi.advanceTimersByTime(1_000);
		expect(toasts.current).toBeNull();
		toasts.show('Kaas verwijderd', undo(log, 'kaas'));
		toasts.act();
		expect(toasts.current).toBeNull();
	});

	it('drops the history for any other toast', () => {
		const log: string[] = [];
		toasts.show('Melk verwijderd', undo(log, 'melk'));
		toasts.show('Pasta gepland', { label: 'Nakijken', run: () => log.push('nakijken') });
		toasts.act();
		expect(log).toEqual(['nakijken']);
		expect(toasts.current).toBeNull();
	});

	it('drops the history for a toast without an action', () => {
		const log: string[] = [];
		toasts.show('Melk verwijderd', undo(log, 'melk'));
		toasts.show('Mislukt');
		toasts.act();
		expect(log).toEqual([]);
		expect(toasts.current?.message).toBe('Mislukt');
	});

	it(`keeps at most ${MAX_UNDO}`, () => {
		const log: string[] = [];
		for (let i = 0; i < MAX_UNDO + 2; i++) toasts.show(`${i}`, undo(log, `${i}`));
		for (let i = 0; i < MAX_UNDO + 2; i++) toasts.act();
		expect(log).toHaveLength(MAX_UNDO);
		expect(log.at(-1)).toBe('2');
	});
});

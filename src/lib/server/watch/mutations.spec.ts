import { describe, expect, it } from 'vitest';
import { parseWatchBatch } from './mutations';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe('watch mutations', () => {
	it('takes shop-mode mutations only', () => {
		const parsed = parseWatchBatch({
			mutations: [
				{ id: id(1), type: 'start_trip', listId: 1 },
				{ id: id(2), type: 'tick', entryId: 5, tripId: 3, at: '2026-12-10T10:00:00.000Z' },
				{ id: id(3), type: 'not_bought', entryId: 6, tripId: 3, reason: null },
				{ id: id(4), type: 'untick', entryId: 5, tripId: 3 },
				{ id: id(5), type: 'end_trip', tripId: 3 },
				{ id: id(6), type: 'remove', entryId: 5 },
				{ id: id(7), type: 'tick' }
			]
		});
		expect(parsed).toEqual([
			{ id: id(1), type: 'start_trip', listId: 1 },
			{
				id: id(2),
				type: 'tick',
				entryId: 5,
				tripId: 3,
				at: '2026-12-10T10:00:00.000Z'
			},
			{ id: id(3), type: 'not_bought', entryId: 6, tripId: 3, at: undefined, reason: null },
			{ id: id(4), type: 'untick', entryId: 5, tripId: 3, at: undefined },
			{ id: id(5), type: 'end_trip', tripId: 3 },
			'not allowed from a watch: remove',
			'invalid entryId'
		]);
	});

	it('rejects anything that is not a batch', () => {
		expect(parseWatchBatch(null)).toBeNull();
		expect(parseWatchBatch({})).toBeNull();
		expect(parseWatchBatch({ mutations: [] })).toBeNull();
		expect(parseWatchBatch({ mutations: Array(201).fill({}) })).toBeNull();
	});
});

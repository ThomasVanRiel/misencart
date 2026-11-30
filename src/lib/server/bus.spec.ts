import { describe, expect, it } from 'vitest';
import { listenerCount, publish, subscribe } from './bus';

describe('bus', () => {
	it('only tells the family whose data changed', () => {
		const got: string[] = [];
		const a = subscribe(1, () => got.push('a'));
		const b = subscribe(2, () => got.push('b'));
		publish(1, { scope: 'list' });
		expect(got).toEqual(['a']);
		a();
		b();
		expect(listenerCount()).toBe(0);
	});
});

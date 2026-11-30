import { describe, expect, it } from 'vitest';
import { PinLimiter } from './ratelimit';

const limits = {
	perIp: { failures: 3, windowMs: 1000, lockMs: 5000 },
	global: { failures: 5, windowMs: 1000, lockMs: 10000 }
};

describe('PinLimiter', () => {
	it('locks an IP out after repeated failures', () => {
		const l = new PinLimiter(limits);
		l.fail('a', 0);
		l.fail('a', 10);
		expect(l.retryAfter('a', 20)).toBe(0);
		l.fail('a', 20);
		expect(l.retryAfter('a', 20)).toBe(5000);
		expect(l.retryAfter('a', 4000)).toBe(1020);
		expect(l.retryAfter('a', 5020)).toBe(0);
		expect(l.retryAfter('b', 20)).toBe(0);
	});

	it('forgets failures outside the window', () => {
		const l = new PinLimiter(limits);
		l.fail('a', 0);
		l.fail('a', 10);
		l.fail('a', 2000);
		expect(l.retryAfter('a', 2000)).toBe(0);
	});

	it('resets an IP on success', () => {
		const l = new PinLimiter(limits);
		l.fail('a', 0);
		l.fail('a', 10);
		l.succeed('a');
		l.fail('a', 20);
		expect(l.retryAfter('a', 20)).toBe(0);
	});

	it('locks everyone out when many IPs guess', () => {
		const l = new PinLimiter(limits);
		for (let i = 0; i < 5; i++) l.fail(`ip${i}`, i);
		expect(l.retryAfter('innocent', 10)).toBeGreaterThan(9000);
		expect(l.retryAfter('innocent', 10_010)).toBe(0);
	});
});

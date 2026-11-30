import { describe, expect, it } from 'vitest';
import { hashPin, validatePin, verifyPin } from './pin';

describe('PIN hashing', () => {
	it('verifies the right PIN and rejects others', async () => {
		const stored = await hashPin('482915');
		expect(stored).toMatch(/^scrypt\$32768\$8\$1\$[\w-]+\$[\w-]+$/);
		expect(await verifyPin('482915', stored)).toBe(true);
		expect(await verifyPin('482916', stored)).toBe(false);
		expect(await verifyPin('', stored)).toBe(false);
	});

	it('salts every hash', async () => {
		expect(await hashPin('482915')).not.toBe(await hashPin('482915'));
	});

	it('rejects malformed stored values', async () => {
		expect(await verifyPin('482915', 'plain')).toBe(false);
		expect(await verifyPin('482915', 'bcrypt$x$y')).toBe(false);
	});

	it('validates length', () => {
		expect(validatePin('1234567')).toBe('too_short');
		expect(validatePin('12345678')).toBeNull();
		expect(validatePin('x'.repeat(65))).toBe('too_long');
	});
});

import { describe, expect, it } from 'vitest';
import { safeNext } from './cookies';

describe('safeNext', () => {
	it('only allows paths on this site', () => {
		expect(safeNext('/oauth/authorize?client_id=x')).toBe('/oauth/authorize?client_id=x');
		expect(safeNext('//evil.com')).toBeNull();
		expect(safeNext('/\\evil.com')).toBeNull();
		expect(safeNext('https://evil.com')).toBeNull();
		expect(safeNext(undefined)).toBeNull();
	});
});

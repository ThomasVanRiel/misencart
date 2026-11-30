import { describe, expect, it } from 'vitest';
import { isCrossSiteForm } from './csrf';

const SELF = 'https://boodschappen.example.com';
const req = (headers: Record<string, string>, method = 'POST') =>
	new Request(`${SELF}/x`, { method, headers });

describe('cross-site form check', () => {
	it('blocks forms from elsewhere or without an origin', () => {
		const form = { 'content-type': 'application/x-www-form-urlencoded' };
		expect(isCrossSiteForm(req({ ...form, origin: 'https://evil.com' }), SELF, '/login')).toBe(
			true
		);
		expect(isCrossSiteForm(req(form), SELF, '/login')).toBe(true);
		expect(isCrossSiteForm(req({ 'content-type': 'text/plain; charset=utf-8' }), SELF, '/x')).toBe(
			true
		);
	});

	it('lets same-site forms, JSON, GET and the token endpoint through', () => {
		const form = { 'content-type': 'application/x-www-form-urlencoded' };
		expect(isCrossSiteForm(req({ ...form, origin: SELF }), SELF, '/login')).toBe(false);
		expect(isCrossSiteForm(req({ 'content-type': 'application/json' }), SELF, '/mcp')).toBe(false);
		expect(isCrossSiteForm(req({}, 'GET'), SELF, '/login')).toBe(false);
		expect(isCrossSiteForm(req(form), SELF, '/oauth/token')).toBe(false);
	});
});

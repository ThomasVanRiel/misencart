import { describe, expect, it } from 'vitest';
import type { Db } from '../db/client';
import type { TokenScope } from '../db/schema';
import { forMcp, forWatch } from './api';

function locals(scope: TokenScope): App.Locals {
	return {
		session: null,
		household: { id: 3 } as App.Locals['household'],
		db: {} as Db,
		apiToken: {
			id: 9,
			label: 'Pixel Watch 3',
			memberId: 2,
			memberName: 'Lies',
			scope,
			locale: 'nl',
			createdAt: '2026-12-10T10:00:00.000Z',
			lastUsedAt: null
		},
		locale: 'nl'
	};
}

const status = (fn: () => unknown) => {
	try {
		fn();
		return 200;
	} catch (e) {
		return (e as { status: number }).status;
	}
};

describe('token scopes per endpoint', () => {
	it("keeps a watch's token off the agent endpoints", () => {
		expect(status(() => forMcp(locals('shop')))).toBe(403);
		expect(forMcp(locals('read')).token.scope).toBe('read');
	});

	it('lets a watch, or a full token, use shop mode', () => {
		expect(forWatch(locals('shop')).actor).toEqual({ memberId: 2, tokenId: 9 });
		expect(status(() => forWatch(locals('full')))).toBe(200);
		expect(status(() => forWatch(locals('add')))).toBe(403);
		expect(status(() => forWatch(locals('read')))).toBe(403);
	});
});

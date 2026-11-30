import { redirect } from '@sveltejs/kit';
import { getDb } from '../db/index';
import { getPinHash, type SessionInfo } from './sessions';

/** For page loads: a signed-in device with a chosen member, or a redirect. */
export function requireMember(session: SessionInfo | null): SessionInfo & { memberId: number } {
	if (!session) redirect(303, getPinHash(getDb()) ? '/login' : '/setup');
	if (!session.memberId) redirect(303, '/who');
	return session as SessionInfo & { memberId: number };
}

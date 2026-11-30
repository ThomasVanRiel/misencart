import { redirect } from '@sveltejs/kit';
import type { Db } from '../db/client';
import { getSystem } from '../db/index';
import { listHouseholds } from '../system/households';
import type { Household } from '../system/schema';
import type { SessionInfo } from './sessions';

export interface Member {
	session: SessionInfo & { memberId: number };
	household: Household;
	db: Db;
}

/** For page loads: a signed-in device with a chosen member, or a redirect. */
export function requireMember(locals: App.Locals): Member {
	const { session, household, db } = locals;
	if (!session || !household || !db) {
		redirect(303, listHouseholds(getSystem()).length ? '/login' : '/setup');
	}
	if (!session.memberId) redirect(303, '/who');
	return { session: session as Member['session'], household, db };
}

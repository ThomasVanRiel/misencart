import { requireMember } from '#lib/server/auth/guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const { session, household } = requireMember(locals);
	return {
		me: session.memberName,
		family: household.name,
		isAdmin: household.isAdmin
	};
};

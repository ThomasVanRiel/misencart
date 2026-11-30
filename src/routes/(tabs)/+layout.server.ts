import { requireMember } from '#lib/server/auth/guard.ts';
import { getListView } from '#lib/server/list/queries.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ depends, locals }) => {
	const { session, db, household } = requireMember(locals);
	depends('app:list');
	return {
		view: getListView(db),
		me: session.memberName,
		household: { id: household.id, name: household.name, isAdmin: household.isAdmin }
	};
};

import { requireMember } from '#lib/server/auth/guard.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getListView } from '#lib/server/list/queries.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ depends, locals }) => {
	const session = requireMember(locals.session);
	depends('app:list');
	return { view: getListView(getDb()), me: session.memberName };
};

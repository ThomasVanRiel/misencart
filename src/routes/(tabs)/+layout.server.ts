import { redirect } from '@sveltejs/kit';
import { getPinHash } from '#lib/server/auth/sessions.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getListView } from '#lib/server/list/queries.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ depends, locals }) => {
	const db = getDb();
	if (!locals.session) redirect(303, getPinHash(db) ? '/login' : '/setup');
	if (!locals.session.memberId) redirect(303, '/who');

	depends('app:list');
	return { view: getListView(db), me: locals.session.memberName };
};

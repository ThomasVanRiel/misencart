import { fail, redirect } from '@sveltejs/kit';
import { clearSessionCookie } from '#lib/server/auth/cookies.ts';
import {
	findOrCreateMember,
	listMembers,
	memberExists,
	MAX_MEMBER_NAME
} from '#lib/server/auth/members.ts';
import { deleteSession, setSessionMember } from '#lib/server/auth/sessions.ts';
import { getDb } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import { nl } from '#lib/i18n/nl.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.session) redirect(303, '/login');
	return { members: listMembers(getDb()), current: locals.session.memberId };
};

export const actions: Actions = {
	pick: async ({ request, locals }) => {
		if (!locals.session) redirect(303, '/login');
		const id = Number(formString(await request.formData(), 'member'));
		const db = getDb();
		if (!Number.isSafeInteger(id) || !memberExists(db, id))
			return fail(400, { error: nl.common.failed });
		setSessionMember(db, locals.session.id, id);
		redirect(303, '/');
	},
	create: async ({ request, locals }) => {
		if (!locals.session) redirect(303, '/login');
		const name = formString(await request.formData(), 'name').trim();
		if (!name || name.length > MAX_MEMBER_NAME) return fail(400, { error: nl.auth.nameRequired });
		const db = getDb();
		setSessionMember(db, locals.session.id, findOrCreateMember(db, name));
		redirect(303, '/');
	},
	logout: ({ locals, cookies }) => {
		if (locals.session) deleteSession(getDb(), locals.session.id);
		clearSessionCookie(cookies);
		redirect(303, '/login');
	}
};

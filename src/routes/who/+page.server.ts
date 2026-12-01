import { fail, redirect } from '@sveltejs/kit';
import { clearSessionCookie, takeNext } from '#lib/server/auth/cookies.ts';
import {
	findOrCreateMember,
	listMembers,
	memberExists,
	MAX_MEMBER_NAME
} from '#lib/server/auth/members.ts';
import { deleteSession, setSessionMember } from '#lib/server/auth/sessions.ts';
import { formString } from '#lib/server/form.ts';
import { t } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

/** Signed in (member may still be unknown), or back to the login. */
function signedIn(locals: App.Locals) {
	if (!locals.session || !locals.db || !locals.household) redirect(303, '/login');
	return { session: locals.session, db: locals.db, household: locals.household };
}

export const load: PageServerLoad = ({ locals }) => {
	const { session, db, household } = signedIn(locals);
	return { members: listMembers(db), current: session.memberId, family: household.name };
};

export const actions: Actions = {
	pick: async ({ request, locals, cookies }) => {
		const { session, db } = signedIn(locals);
		const id = Number(formString(await request.formData(), 'member'));
		if (!Number.isSafeInteger(id) || !memberExists(db, id))
			return fail(400, { error: t.common.failed });
		setSessionMember(db, session.id, id);
		redirect(303, takeNext(cookies) ?? '/');
	},
	create: async ({ request, locals, cookies }) => {
		const { session, db } = signedIn(locals);
		const name = formString(await request.formData(), 'name').trim();
		if (!name || name.length > MAX_MEMBER_NAME) return fail(400, { error: t.auth.nameRequired });
		setSessionMember(db, session.id, findOrCreateMember(db, name));
		redirect(303, takeNext(cookies) ?? '/');
	},
	logout: ({ locals, cookies }) => {
		if (locals.session && locals.db) deleteSession(locals.db, locals.session.id);
		clearSessionCookie(cookies);
		redirect(303, '/login');
	}
};

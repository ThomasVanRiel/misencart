import { fail, redirect } from '@sveltejs/kit';
import { listMembers } from '#lib/server/auth/members.ts';
import { hashPin } from '#lib/server/auth/pin.ts';
import { deleteAllSessions, setPinHash } from '#lib/server/auth/sessions.ts';
import { dbFor, getSystem } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import { ADMIN_COOKIE, deleteAdminSession } from '#lib/server/system/admin.ts';
import { clearAdminCookie, requireAdmin } from '#lib/server/system/admin-guard.ts';
import {
	createInvite,
	findHousehold,
	HouseholdError,
	randomFamilyCode,
	listHouseholds,
	openInvites,
	renameHousehold,
	revokeInvite,
	setHouseholdDisabled
} from '#lib/server/system/households.ts';
import { nl } from '#lib/i18n/nl.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => {
	requireAdmin(cookies);
	const system = getSystem();
	return {
		families: listHouseholds(system).map((h) => ({
			id: h.id,
			name: h.name,
			createdAt: h.createdAt,
			disabled: !!h.disabledAt,
			members: h.disabledAt ? null : listMembers(dbFor(h)).length
		})),
		invites: openInvites(system)
	};
};

const idFrom = async (request: Request) => Number(formString(await request.formData(), 'id'));

export const actions: Actions = {
	invite: ({ cookies, url }) => {
		requireAdmin(cookies);
		const token = createInvite(getSystem());
		return { link: `${url.origin}/setup?invite=${token}` };
	},
	revoke: async ({ cookies, request }) => {
		requireAdmin(cookies);
		revokeInvite(getSystem(), await idFrom(request));
	},
	rename: async ({ cookies, request }) => {
		requireAdmin(cookies);
		const form = await request.formData();
		try {
			renameHousehold(getSystem(), Number(formString(form, 'id')), formString(form, 'name'));
		} catch (e) {
			if (e instanceof HouseholdError) return fail(400, { renameError: nl.auth.familyTaken });
			throw e;
		}
	},
	/** A friend forgot their family code: set a new random one, sign their phones out. */
	resetCode: async ({ cookies, request }) => {
		requireAdmin(cookies);
		const household = findHousehold(getSystem(), await idFrom(request));
		if (!household) return fail(404);
		const code = randomFamilyCode();
		const db = dbFor(household);
		setPinHash(db, await hashPin(code));
		deleteAllSessions(db);
		return { newCode: { family: household.name, code } };
	},
	disable: async ({ cookies, request }) => {
		requireAdmin(cookies);
		setHouseholdDisabled(getSystem(), await idFrom(request), true);
	},
	enable: async ({ cookies, request }) => {
		requireAdmin(cookies);
		setHouseholdDisabled(getSystem(), await idFrom(request), false);
	},
	logout: ({ cookies }) => {
		deleteAdminSession(getSystem(), cookies.get(ADMIN_COOKIE));
		clearAdminCookie(cookies);
		redirect(303, '/admin/login');
	}
};

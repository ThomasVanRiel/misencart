import { error, fail } from '@sveltejs/kit';
import { requireMember } from '#lib/server/auth/guard.ts';
import { listMembers } from '#lib/server/auth/members.ts';
import { dbFor, getSystem } from '#lib/server/db/index.ts';
import { formString } from '#lib/server/form.ts';
import {
	createInvite,
	listHouseholds,
	openInvites,
	HouseholdError,
	renameHousehold,
	revokeInvite,
	setHouseholdDisabled
} from '#lib/server/system/households.ts';
import { nl } from '#lib/i18n/nl.ts';
import type { Actions, PageServerLoad } from './$types';

function requireAdmin(locals: App.Locals) {
	const member = requireMember(locals);
	// other families don't learn this page exists
	if (!member.household.isAdmin) error(404);
	return member;
}

export const load: PageServerLoad = ({ locals }) => {
	const { household } = requireAdmin(locals);
	const system = getSystem();
	return {
		me: household.id,
		families: listHouseholds(system).map((h) => ({
			id: h.id,
			name: h.name,
			createdAt: h.createdAt,
			disabled: !!h.disabledAt,
			isAdmin: h.isAdmin,
			members: h.disabledAt ? null : listMembers(dbFor(h)).length
		})),
		invites: openInvites(system)
	};
};

const idFrom = async (request: Request) => Number(formString(await request.formData(), 'id'));

export const actions: Actions = {
	invite: ({ locals, url }) => {
		requireAdmin(locals);
		const token = createInvite(getSystem());
		return { link: `${url.origin}/setup?invite=${token}` };
	},
	revoke: async ({ locals, request }) => {
		requireAdmin(locals);
		revokeInvite(getSystem(), await idFrom(request));
	},
	disable: async ({ locals, request }) => {
		const { household } = requireAdmin(locals);
		const id = await idFrom(request);
		if (id === household.id) return fail(400);
		setHouseholdDisabled(getSystem(), id, true);
	},
	rename: async ({ locals, request }) => {
		requireAdmin(locals);
		const form = await request.formData();
		try {
			renameHousehold(getSystem(), Number(formString(form, 'id')), formString(form, 'name'));
		} catch (e) {
			if (e instanceof HouseholdError) return fail(400, { renameError: nl.auth.familyTaken });
			throw e;
		}
	},
	enable: async ({ locals, request }) => {
		requireAdmin(locals);
		setHouseholdDisabled(getSystem(), await idFrom(request), false);
	}
};

import { fail } from '@sveltejs/kit';
import { requireMember } from '#lib/server/auth/guard.ts';
import { familyLanguage, setFamilyLanguage } from '#lib/server/db/language.ts';
import { formString } from '#lib/server/form.ts';
import { isLocale } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const { session, household, db } = requireMember(locals);
	return {
		me: session.memberName,
		family: household.name,
		familyLanguage: familyLanguage(db)
	};
};

export const actions: Actions = {
	language: async ({ request, locals }) => {
		const { session, db } = requireMember(locals);
		const language = formString(await request.formData(), 'language');
		if (!isLocale(language)) return fail(400);
		setFamilyLanguage(db, { memberId: session.memberId }, language);
		return { saved: true };
	}
};

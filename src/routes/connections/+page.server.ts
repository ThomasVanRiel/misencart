import { fail } from '@sveltejs/kit';
import { requireMember } from '#lib/server/auth/guard.ts';
import { listMembers } from '#lib/server/auth/members.ts';
import { formatCode, normalizeCode, pairCodeLimiter, pairings } from '#lib/server/auth/pairing.ts';
import { createToken, listTokens, MAX_LABEL_LENGTH, revokeToken } from '#lib/server/auth/tokens.ts';
import { API_TOKEN_SCOPES, type ApiTokenScope } from '#lib/server/db/schema.ts';
import { formString } from '#lib/server/form.ts';
import { t } from '#lib/i18n/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const { session, db } = requireMember(locals);
	return {
		tokens: listTokens(db),
		members: listMembers(db),
		me: session.memberId,
		origin: url.origin,
		mcpUrl: `${url.origin}/mcp`,
		// opened from a watch's "Open on phone": the pairing code, filled in
		pairCode: formatPairCode(url.searchParams.get('code'))
	};
};

function formatPairCode(raw: string | null): string {
	const code = normalizeCode(raw ?? '');
	return code.length === 8 ? formatCode(code) : '';
}

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const { session, household, db } = requireMember(locals);
		const form = await request.formData();
		const label = formString(form, 'label').trim();
		if (!label || label.length > MAX_LABEL_LENGTH)
			return fail(400, { error: t.connections.labelRequired });
		const memberId = Number(formString(form, 'member')) || session.memberId;
		const scopeRaw = formString(form, 'scope');
		const scope: ApiTokenScope = (API_TOKEN_SCOPES as readonly string[]).includes(scopeRaw)
			? (scopeRaw as ApiTokenScope)
			: 'full';
		if (!listMembers(db).some((m) => m.id === memberId))
			return fail(400, { error: t.common.failed });
		const { token } = createToken(db, { memberId: session.memberId }, household.id, {
			label,
			memberId,
			scope,
			locale: locals.locale
		});
		// shown once: only its hash is stored
		return { created: { label, token } };
	},
	/** A watch showed a code (docs/WATCH.md): it gets a shop-mode token, acting as `member`. */
	pair: async ({ request, locals, getClientAddress }) => {
		const { session, household, db } = requireMember(locals);
		const ip = getClientAddress();
		if (pairCodeLimiter.retryAfter(ip) > 0) return fail(429, { pairError: t.connections.tooMany });
		const form = await request.formData();
		const code = formString(form, 'code');
		const members = listMembers(db);
		const memberId = Number(formString(form, 'member')) || session.memberId;
		const member = members.find((m) => m.id === memberId);
		if (!member) return fail(400, { pairError: t.common.failed, code });
		const pairing = pairings.find(code);
		if (!pairing) {
			pairCodeLimiter.fail(ip);
			return fail(400, { pairError: t.connections.watchWrongCode, code });
		}
		pairCodeLimiter.succeed(ip);
		const label = pairing.deviceName ?? t.connections.watchLabel;
		const { id, token } = createToken(db, { memberId: session.memberId }, household.id, {
			label,
			memberId,
			scope: 'shop',
			locale: locals.locale
		});
		const handed = pairings.approve(pairing.userCode, {
			token,
			member: member.name,
			family: household.name
		});
		if (!handed) {
			// expired in between: the watch will never get this token
			revokeToken(db, { memberId: session.memberId }, id);
			return fail(400, { pairError: t.connections.watchWrongCode, code });
		}
		return { paired: { label } };
	},
	revoke: async ({ request, locals }) => {
		const { session, db } = requireMember(locals);
		const id = Number(formString(await request.formData(), 'id'));
		if (!Number.isSafeInteger(id) || id <= 0) return fail(400, { error: t.common.failed });
		revokeToken(db, { memberId: session.memberId }, id);
		return { revoked: true };
	}
};

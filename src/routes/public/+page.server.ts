import { getSystem } from '#lib/server/db/index.ts';
import {
	filterPublic,
	listPublic,
	publicAuthors,
	type PublicFilters
} from '#lib/server/sharing/public.ts';
import type { PageServerLoad } from './$types';

/** Time filter choices, in minutes. */
const TIMES = [15, 30, 45, 60, 90] as const;

/** Shared recipes, readable without signing in. Filters are plain query parameters. */
export const load: PageServerLoad = ({ url, locals, setHeaders }) => {
	const param = (key: string) => url.searchParams.get(key)?.trim().slice(0, 80) || '';
	const max = Number(param('max'));
	const filters: PublicFilters = {
		q: param('q') || undefined,
		author: param('author') || undefined,
		ingredient: param('ingredient') || undefined,
		maxMinutes: (TIMES as readonly number[]).includes(max) ? max : undefined
	};
	const all = listPublic(getSystem());
	if (!locals.session) setHeaders({ 'cache-control': 'public, max-age=60' });
	return {
		recipes: filterPublic(all, filters),
		total: all.length,
		authors: publicAuthors(all),
		times: TIMES,
		filters: {
			q: filters.q ?? '',
			author: filters.author ?? '',
			ingredient: filters.ingredient ?? '',
			max: filters.maxMinutes ? String(filters.maxMinutes) : ''
		},
		signedIn: !!locals.session?.memberId,
		me: locals.session?.memberId ? locals.session.memberName : null
	};
};

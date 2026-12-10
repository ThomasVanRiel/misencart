/**
 * Shop mode for a paired watch (docs/WATCH.md): one list in walking order. The hook has checked
 * the token (scope `shop` or `full`). `?since=<version>` answers 204 when nothing changed, so a
 * watch can poll cheaply.
 */
import { error, json } from '@sveltejs/kit';
import { forWatch } from '#lib/server/auth/api.ts';
import { closeStaleTrips } from '#lib/server/list/trips.ts';
import { currentVersion, getListView } from '#lib/server/list/queries.ts';
import { watchList } from '#lib/server/watch/list.ts';
import type { ListKind } from '#lib/types.ts';
import type { RequestHandler } from './$types';

const KINDS: readonly string[] = ['weekly', 'bulk'];

export const GET: RequestHandler = ({ locals, url }) => {
	const { db } = forWatch(locals);
	const kind = url.searchParams.get('list') ?? 'weekly';
	if (!KINDS.includes(kind)) error(400, 'list must be weekly or bulk');
	const headers = { 'cache-control': 'no-store' };

	const since = Number(url.searchParams.get('since'));
	if (Number.isSafeInteger(since) && since > 0) {
		// trips nobody ticked in for an hour end on read, as for the app
		db.transaction((tx) => closeStaleTrips(tx, { memberId: null }));
		if (currentVersion(db) === since) return new Response(null, { status: 204, headers });
	}

	const list = watchList(getListView(db), kind as ListKind);
	if (!list) error(404, 'list not found');
	return json(list, { headers });
};

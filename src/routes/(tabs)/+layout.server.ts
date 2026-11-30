import { getDb } from '#lib/server/db/index.ts';
import { getListView } from '#lib/server/list/queries.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ depends }) => {
	depends('app:list');
	return { view: getListView(getDb()) };
};

import { asc } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.ts';
import { lists } from '#lib/server/db/schema.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const rows = getDb()
		.select({ id: lists.id, kind: lists.kind })
		.from(lists)
		.orderBy(asc(lists.id))
		.all();
	return { lists: rows };
};

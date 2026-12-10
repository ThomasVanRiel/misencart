import { asc } from 'drizzle-orm';
import { requireMember } from '#lib/server/auth/guard.ts';
import { lists } from '#lib/server/db/schema.ts';
import { listProducts, walkingOrder } from '#lib/server/products/products.ts';
import { listCategories } from '#lib/server/categories/categories.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, depends }) => {
	const { db } = requireMember(locals);
	depends('app:list');
	const listRows = db
		.select({ id: lists.id, kind: lists.kind })
		.from(lists)
		.orderBy(asc(lists.id))
		.all();
	return {
		products: listProducts(db),
		categories: listCategories(db),
		lists: listRows,
		/** placed products per list, in walking order */
		order: Object.fromEntries(
			listRows.map((l) => [l.id, walkingOrder(db, l.id).map((o) => o.itemId)])
		)
	};
};

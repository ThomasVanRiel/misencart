import { requireMember } from '#lib/server/auth/guard.ts';
import {
	CATEGORY_HUES,
	itemCategories,
	listCategories
} from '#lib/server/categories/categories.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, depends }) => {
	const { db } = requireMember(locals);
	depends('app:list');
	const counts = new Map<number, number>();
	for (const { categoryId } of itemCategories(db).values()) {
		if (categoryId !== null) counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
	}
	return {
		categories: listCategories(db).map((c) => ({ ...c, products: counts.get(c.id) ?? 0 })),
		hues: [...CATEGORY_HUES]
	};
};

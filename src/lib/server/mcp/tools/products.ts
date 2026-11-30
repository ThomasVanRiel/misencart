/** Product search: lets an agent pick the existing product instead of creating a near-duplicate. */
import { z } from 'zod';
import { createIndex } from '../../../search';
import { getCatalog } from '../../list/queries';
import { amountText } from '../format';
import { R, tool } from '../tool';

const searchProducts = tool({
	name: 'search_products',
	scopes: R,
	title: 'Search products',
	description:
		"Search the family's products by name or other name (aliases), tolerating typos, best match first. Use the exact product name from the results with add_items.",
	input: {
		query: z.string().min(1).max(80),
		limit: z.number().int().min(1).max(25).default(8)
	},
	write: false,
	run(ctx, { query, limit }) {
		const index = createIndex(getCatalog(ctx.db));
		return {
			products: index.search(query, limit).map((r) => ({
				name: r.item.name,
				match: r.kind,
				matched_alias: r.viaAlias ? r.matched : undefined,
				other_names: r.item.aliases.length ? r.item.aliases : undefined,
				usual_amount: r.item.usualQty ? amountText(r.item.usualQty) : undefined,
				last_added: r.item.lastAddedAt ?? undefined
			}))
		};
	}
});

export const productTools = [searchProducts];

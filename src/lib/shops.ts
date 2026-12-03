/** Shops on the client: which a list offers, and what to call them. */
import { t } from './i18n/index.ts';
import type { ShopSummary } from './types.ts';

/** The shops a list can be in: every named shop, and the list's own unnamed one. */
export function shopOptions(shops: ShopSummary[], listId: number): ShopSummary[] {
	return shops.filter((s) => s.name !== null || s.homeListId === listId);
}

export function shopName(shop: ShopSummary | undefined): string {
	return shop?.name ?? t.shop.usualShop;
}

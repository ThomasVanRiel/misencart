import { invalidate } from '$app/navigation';

/**
 * Re-run the list loader. Keeps `page.state` so open sheets stay open
 * (SvelteKit 3's `invalidate` resets it by default).
 */
export function refreshList(): Promise<void> {
	return invalidate('app:list', true);
}

import { toasts } from './toast.svelte.ts';
import { currentLocale, t } from '#lib/i18n/index.ts';
import { localizePath } from '#lib/paths.ts';

/**
 * Share a shared recipe's public link: the share sheet where there is one (phones; the installed
 * app shows no address bar), else the clipboard.
 */
export async function sharePublicLink(slug: string, title: string): Promise<void> {
	const url = new URL(localizePath(`/public/${slug}`, currentLocale()), location.origin).href;
	if (navigator.share) {
		try {
			await navigator.share({ title, url });
			return;
		} catch (e) {
			if (e instanceof DOMException && e.name === 'AbortError') return; // closed the sheet
		}
	}
	try {
		await navigator.clipboard.writeText(url);
		toasts.show(t.shared.linkCopied);
	} catch {
		toasts.show(t.common.failed);
	}
}

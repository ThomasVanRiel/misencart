/**
 * Back links on pushed pages (Instellingen and its subpages).
 * Step back in history only when the previous page is this page's parent; otherwise
 * navigate to the parent. A blind history.back() loops (Producten → Instellingen → Producten)
 * or leaves the app.
 */

/** the last main screen (Week, Lijst, Recepten) this tab showed; set by the (tabs) layout */
let lastMain: string | null = null;

export function rememberMain(url: URL) {
	lastMain = url.pathname + url.search;
}

export function mainScreen(): string | null {
	return lastMain;
}

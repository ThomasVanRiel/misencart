/**
 * The UI language, per device: Dutch (the reference), English or French. `t` holds the strings
 * of the current request (server, via setLocaleSource in hooks) or page (browser, from
 * <html lang>), so components and server code read `t.list.title` without passing a locale.
 * Changing the language reloads the page.
 */
import { en } from './en.ts';
import { fr } from './fr.ts';
import { nl } from './nl.ts';

/** `typeof nl` without its literal strings: the shape every language fills in. */
type Widen<T> = T extends string
	? string
	: T extends (...args: infer A) => infer R
		? (...args: A) => Widen<R>
		: T extends object
			? { readonly [K in keyof T]: Widen<T[K]> }
			: T;
export type Messages = Widen<typeof nl>;

export const LOCALES = ['nl', 'en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'nl';
/** device preference; absent = the browser's language */
export const LOCALE_COOKIE = 'misencart_lang';
/** each language in its own words, for the picker */
export const LOCALE_NAMES: Record<Locale, string> = {
	nl: 'Nederlands',
	en: 'English',
	fr: 'Français'
};

export const messages: Record<Locale, Messages> = { nl, en, fr };

export function isLocale(value: unknown): value is Locale {
	return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * The device's pick (cookie), else the server's default language; with the default "auto", the
 * first supported language in Accept-Language, else Dutch.
 */
export function pickLocale(
	cookie: string | undefined,
	acceptLanguage: string | null,
	serverDefault: Locale | 'auto' = 'auto'
): Locale {
	if (isLocale(cookie)) return cookie;
	if (serverDefault !== 'auto') return serverDefault;
	const wanted = (acceptLanguage ?? '')
		.split(',')
		.map((part, i) => {
			const [tag, ...params] = part.trim().split(';');
			const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
			return { lang: tag.split('-')[0].toLowerCase(), q: q ? Number(q.slice(2)) : 1, i };
		})
		.filter((w) => w.q > 0)
		.sort((a, b) => b.q - a.q || a.i - b.i);
	return wanted.map((w) => w.lang).find(isLocale) ?? DEFAULT_LOCALE;
}

let source: () => Locale | undefined = () => {
	const lang = typeof document === 'undefined' ? undefined : document.documentElement.lang;
	return isLocale(lang) ? lang : undefined;
};

/** The server sets this to read the current request's locale. */
export function setLocaleSource(get: () => Locale | undefined): void {
	source = get;
}

export function currentLocale(): Locale {
	return source() ?? DEFAULT_LOCALE;
}

/** The current language's strings; resolved on every access, so never cache a section. */
export const t: Messages = new Proxy({} as Messages, {
	get: (_, key) => messages[currentLocale()][key as keyof Messages]
});

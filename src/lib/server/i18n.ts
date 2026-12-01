import { AsyncLocalStorage } from 'node:async_hooks';
import { setLocaleSource, type Locale } from '#lib/i18n/index.ts';

/** Each request renders in its own language; code outside a request (MCP, scripts) gets Dutch. */
const store = new AsyncLocalStorage<Locale>();
setLocaleSource(() => store.getStore());

export function withLocale<T>(locale: Locale, fn: () => T): T {
	return store.run(locale, fn);
}

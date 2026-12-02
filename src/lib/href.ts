/**
 * `resolve()` from $app/paths, in the device's language: href('/(tabs)/recipes') is
 * "/recepten" on a Dutch device, "/recettes" on a French one (#lib/paths.ts). Use it for every
 * link and goto(); it returns a ResolvedPathname, so the navigation lint rule accepts it.
 */
import { resolve } from '$app/paths';
import type { ResolvedPathname } from '$app/types';
import { currentLocale } from './i18n/index.ts';
import { localizePath } from './paths.ts';

export const href = ((...args: Parameters<typeof resolve>) =>
	localizePath(resolve(...args), currentLocale()) as ResolvedPathname) as typeof resolve;

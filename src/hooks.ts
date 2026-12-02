import type { Reroute } from '@sveltejs/kit/hooks';
import { canonicalPath } from '#lib/paths.ts';

/** Translated URLs ("/recepten/12", "/recettes/12") render the route they stand for. */
export const reroute: Reroute = ({ url }) => {
	const path = canonicalPath(url.pathname);
	if (path !== url.pathname) return path;
};

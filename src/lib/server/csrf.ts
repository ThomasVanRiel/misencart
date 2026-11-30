/**
 * Cross-site form protection. SvelteKit's own origin check is switched off
 * (`csrf.trustedOrigins: ['*']` in vite.config.ts) because it also rejects requests without an
 * `Origin` header, which is how OAuth clients call the token endpoint from their servers. This
 * is the same check, with the endpoints that never look at cookies left out: the token endpoint
 * (code + PKCE) and `/api/add` (API token only).
 */
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const FORM_TYPES = [
	'application/x-www-form-urlencoded',
	'multipart/form-data',
	'text/plain',
	'text/ping',
	'application/x-sveltekit-formdata'
];

/** Paths that don't rely on cookies and must accept requests from other servers. */
export const CSRF_EXEMPT = new Set(['/oauth/token', '/api/add']);

/** Would a browser send this cross-site without a CORS preflight? */
function simpleRequest(request: Request): boolean {
	const type = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
	return !type || FORM_TYPES.includes(type);
}

export function isCrossSiteForm(request: Request, selfOrigin: string, path: string): boolean {
	return (
		MUTATING.has(request.method) &&
		!CSRF_EXEMPT.has(path) &&
		simpleRequest(request) &&
		request.headers.get('origin') !== selfOrigin
	);
}

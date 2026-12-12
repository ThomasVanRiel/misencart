/**
 * OAuth 2.1 for the MCP endpoint, so clients that only sign in through a browser (claude.ai web
 * connectors) can connect. The server is its own authorization server:
 *
 * - discovery: protected-resource metadata (RFC 9728) and authorization-server metadata (RFC 8414)
 * - dynamic client registration (RFC 7591), clients stored server-wide in the system database
 * - authorization code + PKCE (S256 only); a signed-in family member approves on /oauth/authorize
 *   and chooses who the agent acts as and what it may do
 * - the access token is an ordinary API token (`mc_…`) in that family's database: it shows up
 *   under Koppelingen and is revoked there. No expiry and no refresh token, like the tokens
 *   made by hand.
 *
 * Authorization codes live in memory for a few minutes: a restart only interrupts a sign-in in
 * progress.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, isNull, lt } from 'drizzle-orm';
import { API_TOKEN_SCOPES, type ApiTokenScope } from '../db/schema';
import type { Locale } from '../../i18n/locales';
import type { SystemDb } from '../system/households';
import { oauthClients, type OauthClient } from '../system/schema';
import { PinLimiter } from './ratelimit';

export const MCP_RESOURCE_PATH = '/mcp';
export const AUTHORIZE_PATH = '/oauth/authorize';
export const TOKEN_PATH = '/oauth/token';
export const REGISTER_PATH = '/oauth/register';
export const PROTECTED_RESOURCE_METADATA_PATH = '/.well-known/oauth-protected-resource';

export const CODE_TTL_MS = 10 * 60_000;
/** Registered clients that never got a token are removed after this. */
export const UNUSED_CLIENT_MS = 24 * 60 * 60_000;
const MAX_REDIRECT_URIS = 5;
const MAX_URI_LENGTH = 500;
export const MAX_CLIENT_NAME = 60;

/** Registration needs no sign-in, so it is rate-limited per IP (every registration counts). */
export const registerLimiter = new PinLimiter({
	perIp: { failures: 20, windowMs: 60 * 60_000, lockMs: 60 * 60_000 },
	global: { failures: 200, windowMs: 60 * 60_000, lockMs: 60 * 60_000 }
});

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const random = () => randomBytes(32).toString('base64url');

function sameSecret(a: string, b: string): boolean {
	const x = Buffer.from(a);
	const y = Buffer.from(b);
	return x.length === y.length && timingSafeEqual(x, y);
}

export class OAuthError extends Error {
	constructor(
		/** RFC 6749 / 7591 error code */
		readonly code: string,
		readonly description: string,
		readonly status = 400
	) {
		super(description);
	}

	toJSON() {
		return { error: this.code, error_description: this.description };
	}
}

// --- metadata ---

export function protectedResourceMetadata(origin: string) {
	return {
		resource: `${origin}${MCP_RESOURCE_PATH}`,
		authorization_servers: [origin],
		bearer_methods_supported: ['header'],
		scopes_supported: [...API_TOKEN_SCOPES],
		resource_name: 'MiseEnCart'
	};
}

export function authorizationServerMetadata(origin: string) {
	return {
		issuer: origin,
		authorization_endpoint: `${origin}${AUTHORIZE_PATH}`,
		token_endpoint: `${origin}${TOKEN_PATH}`,
		registration_endpoint: `${origin}${REGISTER_PATH}`,
		response_types_supported: ['code'],
		response_modes_supported: ['query'],
		grant_types_supported: ['authorization_code'],
		code_challenge_methods_supported: ['S256'],
		token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
		scopes_supported: [...API_TOKEN_SCOPES],
		authorization_response_iss_parameter_supported: true
	};
}

/**
 * The discovery documents, by path. Served from the hook (a `.well-known` route folder is
 * outside the TypeScript project). The suffixed forms are where clients look for a resource or
 * issuer with a path.
 */
export function wellKnown(path: string, origin: string): object | null {
	switch (path) {
		case PROTECTED_RESOURCE_METADATA_PATH:
		case `${PROTECTED_RESOURCE_METADATA_PATH}${MCP_RESOURCE_PATH}`:
			return protectedResourceMetadata(origin);
		case '/.well-known/oauth-authorization-server':
		case `/.well-known/oauth-authorization-server${MCP_RESOURCE_PATH}`:
			return authorizationServerMetadata(origin);
		default:
			return null;
	}
}

/** The `WWW-Authenticate` value for a 401 on /mcp, pointing clients at the metadata. */
export function mcpChallenge(origin: string): string {
	return `Bearer realm="misencart", resource_metadata="${origin}${PROTECTED_RESOURCE_METADATA_PATH}${MCP_RESOURCE_PATH}"`;
}

// --- clients ---

/** https anywhere; plain http only back to this machine (CLI clients listen on localhost). */
export function validRedirectUri(uri: unknown): uri is string {
	if (typeof uri !== 'string' || uri.length > MAX_URI_LENGTH) return false;
	let url: URL;
	try {
		url = new URL(uri);
	} catch {
		return false;
	}
	if (url.hash || url.username || url.password) return false;
	if (url.protocol === 'https:') return true;
	return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

export interface Registration {
	client_id: string;
	client_secret?: string;
	client_id_issued_at: number;
	client_name?: string;
	redirect_uris: string[];
	grant_types: string[];
	response_types: string[];
	token_endpoint_auth_method: string;
}

/** RFC 7591 registration. Throws OAuthError for invalid metadata. */
export function registerClient(system: SystemDb, body: unknown, now = new Date()): Registration {
	if (!body || typeof body !== 'object') {
		throw new OAuthError('invalid_client_metadata', 'expected a JSON object');
	}
	const meta = body as Record<string, unknown>;
	const uris = meta.redirect_uris;
	if (
		!Array.isArray(uris) ||
		!uris.length ||
		uris.length > MAX_REDIRECT_URIS ||
		!uris.every(validRedirectUri)
	) {
		throw new OAuthError(
			'invalid_redirect_uri',
			'redirect_uris: 1 to 5 https URLs (or http on localhost)'
		);
	}
	const grants = meta.grant_types ?? ['authorization_code'];
	if (!Array.isArray(grants) || !grants.includes('authorization_code')) {
		throw new OAuthError('invalid_client_metadata', 'only authorization_code is supported');
	}
	const method =
		typeof meta.token_endpoint_auth_method === 'string' ? meta.token_endpoint_auth_method : 'none';
	if (!['none', 'client_secret_post', 'client_secret_basic'].includes(method)) {
		throw new OAuthError('invalid_client_metadata', 'unsupported token_endpoint_auth_method');
	}
	const name =
		typeof meta.client_name === 'string' && meta.client_name.trim()
			? meta.client_name.trim().slice(0, MAX_CLIENT_NAME)
			: null;

	// clients that registered but never got a token
	system
		.delete(oauthClients)
		.where(
			and(
				isNull(oauthClients.lastUsedAt),
				lt(oauthClients.createdAt, new Date(now.getTime() - UNUSED_CLIENT_MS).toISOString())
			)
		)
		.run();

	const id = `mcc_${random()}`;
	const secret = method === 'none' ? null : random();
	system
		.insert(oauthClients)
		.values({
			id,
			name,
			redirectUris: uris,
			secretHash: secret ? sha256(secret) : null,
			createdAt: now.toISOString()
		})
		.run();
	return {
		client_id: id,
		...(secret ? { client_secret: secret } : {}),
		client_id_issued_at: Math.floor(now.getTime() / 1000),
		...(name ? { client_name: name } : {}),
		redirect_uris: uris,
		grant_types: ['authorization_code'],
		response_types: ['code'],
		token_endpoint_auth_method: method
	};
}

export function findClient(system: SystemDb, id: string): OauthClient | undefined {
	if (!id || id.length > 100) return undefined;
	return system.select().from(oauthClients).where(eq(oauthClients.id, id)).get();
}

/** Check the client's secret, if it registered with one. */
export function clientAuthenticated(client: OauthClient, secret: string | null): boolean {
	if (!client.secretHash) return true;
	return !!secret && sameSecret(sha256(secret), client.secretHash);
}

export function markClientUsed(system: SystemDb, clientId: string, now = new Date()): void {
	system
		.update(oauthClients)
		.set({ lastUsedAt: now.toISOString() })
		.where(eq(oauthClients.id, clientId))
		.run();
}

// --- authorization request ---

export interface AuthorizeRequest {
	clientId: string;
	clientName: string | null;
	redirectUri: string;
	state: string | null;
	codeChallenge: string;
	/** what the client asked for, as a default for the form */
	scope: ApiTokenScope;
}

/**
 * Errors we can't send back to the client, because we can't trust where it wants us to go.
 * These are shown on the page instead of redirecting.
 */
export class UntrustedRedirect extends Error {}

const PKCE_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
const PKCE_VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

/** The broadest scope the client asked for (no scope = everything; the person can lower it). */
export function requestedScope(scope: string | null): ApiTokenScope {
	const asked = (scope ?? '').split(/\s+/).filter(Boolean);
	if (!asked.length || asked.includes('full')) return 'full';
	if (asked.includes('add')) return 'add';
	if (asked.includes('read')) return 'read';
	return 'full';
}

/** Does a `resource` parameter (RFC 8707), if any, name our MCP endpoint? */
export function validResource(resource: string | null, origin: string): boolean {
	if (!resource) return true;
	return resource.replace(/\/+$/, '') === `${origin}${MCP_RESOURCE_PATH}`;
}

export interface AuthorizeTarget {
	client: OauthClient;
	redirectUri: string;
	state: string | null;
}

/**
 * The client and where to send the answer. Throws UntrustedRedirect when either is unknown:
 * then nothing may be sent back, and the page shows the error itself.
 */
export function authorizeTarget(system: SystemDb, params: URLSearchParams): AuthorizeTarget {
	const client = findClient(system, params.get('client_id') ?? '');
	if (!client) throw new UntrustedRedirect('unknown client');
	const redirectUri = params.get('redirect_uri') ?? '';
	// a client with one registered URI may leave it out (RFC 6749 §3.1.2.3)
	const uri = redirectUri || (client.redirectUris.length === 1 ? client.redirectUris[0] : '');
	if (!client.redirectUris.includes(uri)) throw new UntrustedRedirect('unknown redirect_uri');
	return { client, redirectUri: uri, state: params.get('state') };
}

/**
 * Validate /oauth/authorize parameters. Throws UntrustedRedirect when the client or
 * redirect_uri is unknown, and OAuthError (to send back to the redirect_uri) otherwise.
 */
export function parseAuthorizeRequest(
	system: SystemDb,
	params: URLSearchParams,
	origin: string
): AuthorizeRequest {
	const { client, redirectUri: uri, state } = authorizeTarget(system, params);

	if (params.get('response_type') !== 'code') {
		throw new OAuthError('unsupported_response_type', 'only response_type=code is supported');
	}
	const challenge = params.get('code_challenge') ?? '';
	if (params.get('code_challenge_method') !== 'S256' || !PKCE_CHALLENGE.test(challenge)) {
		throw new OAuthError('invalid_request', 'PKCE with code_challenge_method=S256 is required');
	}
	if (!validResource(params.get('resource'), origin)) {
		throw new OAuthError('invalid_target', 'unknown resource');
	}
	return {
		clientId: client.id,
		clientName: client.name,
		redirectUri: uri,
		state,
		codeChallenge: challenge,
		scope: requestedScope(params.get('scope'))
	};
}

/** Where to send the browser back to, with the code or an error. */
export function redirectWith(
	req: Pick<AuthorizeRequest, 'redirectUri' | 'state'>,
	origin: string,
	values: Record<string, string>
): string {
	const url = new URL(req.redirectUri);
	for (const [k, v] of Object.entries(values)) url.searchParams.set(k, v);
	if (req.state !== null) url.searchParams.set('state', req.state);
	url.searchParams.set('iss', origin);
	return url.toString();
}

// --- codes ---

export interface Grant {
	clientId: string;
	redirectUri: string;
	codeChallenge: string;
	householdId: number;
	/** the member who approved (events show them as the creator of the token) */
	approvedBy: number;
	/** who the agent acts as */
	memberId: number;
	scope: ApiTokenScope;
	label: string;
	/** the approving device's language, for the agent */
	locale: Locale;
}

/** Short-lived, single-use authorization codes, in memory, stored by hash. */
export class CodeStore {
	#codes = new Map<string, Grant & { expiresAt: number }>();

	issue(grant: Grant, now = Date.now()): string {
		for (const [k, v] of this.#codes) if (v.expiresAt <= now) this.#codes.delete(k);
		const code = random();
		this.#codes.set(sha256(code), { ...grant, expiresAt: now + CODE_TTL_MS });
		return code;
	}

	/** The grant for this code, once; a second try finds nothing. */
	take(code: string, now = Date.now()): Grant | null {
		const key = sha256(code);
		const grant = this.#codes.get(key);
		if (!grant) return null;
		this.#codes.delete(key);
		if (grant.expiresAt <= now) return null;
		const rest: Grant & { expiresAt?: number } = { ...grant };
		delete rest.expiresAt;
		return rest;
	}
}

export const codes = new CodeStore();

export function pkceMatches(verifier: string, challenge: string): boolean {
	if (!PKCE_VERIFIER.test(verifier)) return false;
	return sameSecret(createHash('sha256').update(verifier).digest('base64url'), challenge);
}

/** Client credentials from a Basic header or the form (client_secret_post). */
export function clientCredentials(
	authorization: string | null,
	form: { clientId: string | null; clientSecret: string | null }
): { clientId: string | null; clientSecret: string | null } {
	const m = /^Basic\s+(\S+)$/i.exec(authorization ?? '');
	if (m) {
		const decoded = Buffer.from(m[1], 'base64').toString('utf8');
		const i = decoded.indexOf(':');
		if (i > 0) {
			return {
				clientId: decodeURIComponent(decoded.slice(0, i)),
				clientSecret: decodeURIComponent(decoded.slice(i + 1))
			};
		}
	}
	return form;
}

/**
 * The checks of a token request (authorization_code grant) against the stored grant. Returns
 * the grant, or throws OAuthError. Creating the token is left to the caller.
 */
export function redeemCode(
	system: SystemDb,
	store: CodeStore,
	input: {
		grantType: string | null;
		code: string | null;
		redirectUri: string | null;
		codeVerifier: string | null;
		clientId: string | null;
		clientSecret: string | null;
		resource: string | null;
	},
	origin: string,
	now = Date.now()
): Grant {
	if (input.grantType !== 'authorization_code') {
		throw new OAuthError('unsupported_grant_type', 'only authorization_code is supported');
	}
	if (!input.code || !input.codeVerifier || !input.clientId) {
		throw new OAuthError('invalid_request', 'code, code_verifier and client_id are required');
	}
	const client = findClient(system, input.clientId);
	if (!client || !clientAuthenticated(client, input.clientSecret)) {
		throw new OAuthError('invalid_client', 'unknown client or wrong secret', 401);
	}
	if (!validResource(input.resource, origin)) {
		throw new OAuthError('invalid_target', 'unknown resource');
	}
	// taken (and so spent) before any further check: a failed attempt can't be retried
	const grant = store.take(input.code, now);
	if (
		!grant ||
		grant.clientId !== client.id ||
		(input.redirectUri ?? grant.redirectUri) !== grant.redirectUri ||
		!pkceMatches(input.codeVerifier, grant.codeChallenge)
	) {
		throw new OAuthError('invalid_grant', 'invalid, expired or used code');
	}
	return grant;
}

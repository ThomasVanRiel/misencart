import { createHash, randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { openSystemDb, type SystemDb } from '../system/households';
import { oauthClients } from '../system/schema';
import {
	authorizationServerMetadata,
	authorizeTarget,
	CODE_TTL_MS,
	clientCredentials,
	CodeStore,
	mcpChallenge,
	OAuthError,
	parseAuthorizeRequest,
	pkceMatches,
	protectedResourceMetadata,
	redeemCode,
	redirectWith,
	registerClient,
	requestedScope,
	UNUSED_CLIENT_MS,
	UntrustedRedirect,
	validRedirectUri,
	wellKnown,
	type Grant
} from './oauth';

const ORIGIN = 'https://boodschappen.example.com';
const CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
let system: SystemDb;

const verifier = randomBytes(32).toString('base64url');
const challenge = createHash('sha256').update(verifier).digest('base64url');

function register(extra: Record<string, unknown> = {}) {
	return registerClient(system, { client_name: 'Claude', redirect_uris: [CALLBACK], ...extra });
}

function authorizeParams(clientId: string, extra: Record<string, string> = {}) {
	return new URLSearchParams({
		client_id: clientId,
		redirect_uri: CALLBACK,
		response_type: 'code',
		code_challenge: challenge,
		code_challenge_method: 'S256',
		state: 'xyz',
		...extra
	});
}

function grant(clientId: string): Grant {
	return {
		clientId,
		redirectUri: CALLBACK,
		codeChallenge: challenge,
		householdId: 3,
		approvedBy: 1,
		memberId: 2,
		scope: 'add',
		label: 'Claude',
		locale: 'nl'
	};
}

function caught(fn: () => unknown): unknown {
	try {
		fn();
	} catch (e) {
		return e;
	}
	throw new Error('expected a throw');
}

beforeEach(() => {
	system = openSystemDb(':memory:');
});

describe('metadata', () => {
	it('points the MCP resource at this server as its authorization server', () => {
		expect(protectedResourceMetadata(ORIGIN)).toMatchObject({
			resource: `${ORIGIN}/mcp`,
			authorization_servers: [ORIGIN]
		});
		expect(authorizationServerMetadata(ORIGIN)).toMatchObject({
			issuer: ORIGIN,
			authorization_endpoint: `${ORIGIN}/oauth/authorize`,
			token_endpoint: `${ORIGIN}/oauth/token`,
			registration_endpoint: `${ORIGIN}/oauth/register`,
			code_challenge_methods_supported: ['S256']
		});
		expect(wellKnown('/.well-known/oauth-protected-resource/mcp', ORIGIN)).toEqual(
			protectedResourceMetadata(ORIGIN)
		);
		expect(wellKnown('/.well-known/oauth-authorization-server', ORIGIN)).toEqual(
			authorizationServerMetadata(ORIGIN)
		);
		expect(wellKnown('/.well-known/other', ORIGIN)).toBeNull();
		expect(mcpChallenge(ORIGIN)).toContain(
			`resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`
		);
	});
});

describe('client registration', () => {
	it('registers a public client', () => {
		const reg = register();
		expect(reg.client_id).toMatch(/^mcc_/);
		expect(reg.client_secret).toBeUndefined();
		expect(reg.token_endpoint_auth_method).toBe('none');
		expect(reg).toMatchObject({ client_name: 'Claude', redirect_uris: [CALLBACK] });
	});

	it('gives a secret to clients that ask for one, storing only its hash', () => {
		const reg = register({ token_endpoint_auth_method: 'client_secret_post' });
		expect(reg.client_secret).toBeTruthy();
		const row = system.select().from(oauthClients).get()!;
		expect(row.secretHash).not.toBe(reg.client_secret);
	});

	it('refuses bad redirect URIs and grant types', () => {
		for (const redirect_uris of [
			[],
			['http://example.com/cb'],
			['https://example.com/cb#x'],
			['javascript:alert(1)'],
			'https://example.com',
			Array(6).fill(CALLBACK)
		]) {
			expect(caught(() => registerClient(system, { redirect_uris }))).toBeInstanceOf(OAuthError);
		}
		expect(caught(() => register({ grant_types: ['client_credentials'] }))).toBeInstanceOf(
			OAuthError
		);
		expect(
			caught(() => register({ token_endpoint_auth_method: 'private_key_jwt' }))
		).toBeInstanceOf(OAuthError);
		expect(caught(() => registerClient(system, null))).toBeInstanceOf(OAuthError);
	});

	it('allows plain http only back to this machine', () => {
		expect(validRedirectUri('http://localhost:33418/callback')).toBe(true);
		expect(validRedirectUri('http://127.0.0.1:5000/cb')).toBe(true);
		expect(validRedirectUri('http://localhost.evil.com/cb')).toBe(false);
		expect(validRedirectUri('https://user:pw@example.com/cb')).toBe(false);
	});

	it('prunes clients that registered but never got a token', () => {
		const old = registerClient(
			system,
			{ redirect_uris: [CALLBACK] },
			new Date(Date.now() - UNUSED_CLIENT_MS - 1000)
		);
		register();
		expect(
			system
				.select()
				.from(oauthClients)
				.all()
				.map((c) => c.id)
		).not.toContain(old.client_id);
	});
});

describe('authorization request', () => {
	it('accepts a valid request and remembers what it asked for', () => {
		const { client_id } = register();
		expect(
			parseAuthorizeRequest(
				system,
				authorizeParams(client_id, { scope: 'read add', resource: `${ORIGIN}/mcp` }),
				ORIGIN
			)
		).toEqual({
			clientId: client_id,
			clientName: 'Claude',
			redirectUri: CALLBACK,
			state: 'xyz',
			codeChallenge: challenge,
			scope: 'add'
		});
	});

	it('never redirects to an unknown client or URI', () => {
		const { client_id } = register();
		expect(caught(() => authorizeTarget(system, authorizeParams('mcc_nope')))).toBeInstanceOf(
			UntrustedRedirect
		);
		expect(
			caught(() =>
				authorizeTarget(system, authorizeParams(client_id, { redirect_uri: 'https://evil.com/cb' }))
			)
		).toBeInstanceOf(UntrustedRedirect);
		// one registered URI may be left out
		const params = authorizeParams(client_id);
		params.delete('redirect_uri');
		expect(authorizeTarget(system, params).redirectUri).toBe(CALLBACK);
	});

	it('requires a code response, S256 PKCE and our resource', () => {
		const { client_id } = register();
		const errorFor = (extra: Record<string, string>) =>
			(
				caught(() =>
					parseAuthorizeRequest(system, authorizeParams(client_id, extra), ORIGIN)
				) as OAuthError
			).code;
		expect(errorFor({ response_type: 'token' })).toBe('unsupported_response_type');
		expect(errorFor({ code_challenge_method: 'plain' })).toBe('invalid_request');
		expect(errorFor({ code_challenge: 'short' })).toBe('invalid_request');
		expect(errorFor({ resource: 'https://other.example.com/mcp' })).toBe('invalid_target');
	});

	it('defaults to everything; the person lowers it on the page', () => {
		expect(requestedScope(null)).toBe('full');
		expect(requestedScope('read')).toBe('read');
		expect(requestedScope('read add')).toBe('add');
		expect(requestedScope('openid profile')).toBe('full');
	});

	it('sends the code back with state and issuer', () => {
		const url = new URL(
			redirectWith({ redirectUri: `${CALLBACK}?a=1`, state: 's t' }, ORIGIN, { code: 'abc' })
		);
		expect(Object.fromEntries(url.searchParams)).toEqual({
			a: '1',
			code: 'abc',
			state: 's t',
			iss: ORIGIN
		});
	});
});

describe('codes and the token request', () => {
	const input = (clientId: string, code: string, extra = {}) => ({
		grantType: 'authorization_code',
		code,
		redirectUri: CALLBACK,
		codeVerifier: verifier,
		clientId,
		clientSecret: null,
		resource: `${ORIGIN}/mcp`,
		...extra
	});

	it('redeems a code once, with the right verifier', () => {
		const { client_id } = register();
		const store = new CodeStore();
		const code = store.issue(grant(client_id));
		expect(redeemCode(system, store, input(client_id, code), ORIGIN)).toEqual(grant(client_id));
		expect(
			(caught(() => redeemCode(system, store, input(client_id, code), ORIGIN)) as OAuthError).code
		).toBe('invalid_grant');
	});

	it('refuses a wrong verifier, client, redirect or an expired code, and spends the code', () => {
		const { client_id } = register();
		const other = register().client_id;
		const store = new CodeStore();
		const now = Date.now();
		const tries: [Record<string, unknown>, string][] = [
			[{ codeVerifier: randomBytes(32).toString('base64url') }, 'invalid_grant'],
			[{ clientId: other }, 'invalid_grant'],
			[{ redirectUri: 'https://claude.ai/other' }, 'invalid_grant'],
			[{ clientId: 'mcc_unknown' }, 'invalid_client'],
			[{ grantType: 'refresh_token' }, 'unsupported_grant_type'],
			[{ resource: 'https://elsewhere/mcp' }, 'invalid_target']
		];
		for (const [extra, error] of tries) {
			const code = store.issue(grant(client_id), now);
			const e = caught(() => redeemCode(system, store, input(client_id, code, extra), ORIGIN, now));
			expect((e as OAuthError).code).toBe(error);
		}
		const late = store.issue(grant(client_id), now);
		expect(
			(
				caught(() =>
					redeemCode(system, store, input(client_id, late), ORIGIN, now + CODE_TTL_MS)
				) as OAuthError
			).code
		).toBe('invalid_grant');
		// a code that failed a check is gone
		const once = store.issue(grant(client_id), now);
		caught(() =>
			redeemCode(
				system,
				store,
				input(client_id, once, { redirectUri: 'https://x.y/z' }),
				ORIGIN,
				now
			)
		);
		expect(store.take(once, now)).toBeNull();
	});

	it('checks the secret of confidential clients, from the form or Basic', () => {
		const reg = register({ token_endpoint_auth_method: 'client_secret_basic' });
		const store = new CodeStore();
		const code = store.issue(grant(reg.client_id));
		expect(
			(caught(() => redeemCode(system, store, input(reg.client_id, code), ORIGIN)) as OAuthError)
				.code
		).toBe('invalid_client');

		const basic = `Basic ${Buffer.from(`${reg.client_id}:${reg.client_secret}`).toString('base64')}`;
		const creds = clientCredentials(basic, { clientId: null, clientSecret: null });
		const code2 = store.issue(grant(reg.client_id));
		expect(redeemCode(system, store, input(reg.client_id, code2, creds), ORIGIN).memberId).toBe(2);
	});

	it('PKCE: only the verifier that made the challenge', () => {
		expect(pkceMatches(verifier, challenge)).toBe(true);
		expect(pkceMatches(verifier + 'x', challenge)).toBe(false);
		expect(pkceMatches('short', challenge)).toBe(false);
	});
});

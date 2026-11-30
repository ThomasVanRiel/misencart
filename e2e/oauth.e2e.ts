import { createHash, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';

const ACCEPT = 'application/json, text/event-stream';
const CALLBACK = 'https://assistant.example/callback';

test('an assistant connects through OAuth: discover, register, approve, use, revoke', async ({
	page,
	playwright,
	baseURL
}) => {
	const api = await playwright.request.newContext({ baseURL });
	const rpc = (headers: Record<string, string>) =>
		api.post('/mcp', {
			headers: { ...headers, accept: ACCEPT, 'content-type': 'application/json' },
			data: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }
		});

	// discovery starts from the 401 on /mcp
	const challenge = (await rpc({})).headers()['www-authenticate'];
	const metadataUrl = /resource_metadata="([^"]+)"/.exec(challenge)![1];
	const resource = (await (await api.get(metadataUrl)).json()) as {
		resource: string;
		authorization_servers: string[];
	};
	expect(resource.resource).toBe(`${baseURL}/mcp`);
	const server = (await (
		await api.get(`${resource.authorization_servers[0]}/.well-known/oauth-authorization-server`)
	).json()) as Record<string, string>;

	const reg = await api.post(server.registration_endpoint, {
		data: { client_name: 'Testassistent', redirect_uris: [CALLBACK] }
	});
	expect(reg.status()).toBe(201);
	const { client_id } = (await reg.json()) as { client_id: string };

	const verifier = randomBytes(32).toString('base64url');
	const authorize = new URL(server.authorization_endpoint);
	authorize.search = new URLSearchParams({
		response_type: 'code',
		client_id,
		redirect_uri: CALLBACK,
		code_challenge: createHash('sha256').update(verifier).digest('base64url'),
		code_challenge_method: 'S256',
		state: 'st4te',
		scope: 'full',
		resource: resource.resource
	}).toString();

	// the browser is signed in (storage state): the consent page shows right away
	let callback: URL | null = null;
	// the redirect target doesn't exist; seeing the browser ask for it is enough
	page.on('request', (r) => {
		if (r.url().startsWith(CALLBACK)) callback = new URL(r.url());
	});
	await page.goto(authorize.toString());
	await expect(page.getByRole('heading', { name: 'Koppeling toestaan' })).toBeVisible();
	await expect(page.getByText(/Testassistent vraagt toegang/)).toBeVisible();
	const label = `OAuth ${Math.random().toString(36).slice(2, 6)}`;
	await page.getByLabel('Naam van de koppeling').fill(label);
	await page.getByLabel(/Alleen lezen/).check();
	await page.getByRole('button', { name: 'Toestaan' }).click();
	await expect.poll(() => callback?.searchParams.get('state')).toBe('st4te');
	const code = callback!.searchParams.get('code')!;
	expect(callback!.searchParams.get('iss')).toBe(baseURL);

	// the client's server exchanges the code: a form post without an Origin header
	const exchange = (c: string) =>
		api.post(server.token_endpoint, {
			form: {
				grant_type: 'authorization_code',
				code: c,
				redirect_uri: CALLBACK,
				client_id,
				code_verifier: verifier,
				resource: resource.resource
			}
		});
	const tokenRes = await exchange(code);
	expect(tokenRes.status()).toBe(200);
	const token = (await tokenRes.json()) as { access_token: string; scope: string };
	expect(token).toMatchObject({ token_type: 'Bearer', scope: 'read' });
	expect((await exchange(code)).status()).toBe(400); // a code works once

	const list = await rpc({ authorization: `Bearer ${token.access_token}` });
	expect(list.status()).toBe(200);
	const names = ((await list.json()) as { result: { tools: { name: string }[] } }).result.tools.map(
		(t) => t.name
	);
	expect(names).toContain('get_list');
	expect(names).not.toContain('add_items');

	// it is an ordinary connection: listed and revocable under Koppelingen
	await page.goto('/connections');
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: `${label} intrekken` }).click();
	await expect(page.getByRole('button', { name: `${label} intrekken` })).toBeHidden();
	expect((await rpc({ authorization: `Bearer ${token.access_token}` })).status()).toBe(401);

	// refusing sends the person back with access_denied
	callback = null;
	await page.goto(authorize.toString());
	await page.getByRole('button', { name: 'Weigeren' }).click();
	await expect.poll(() => callback?.searchParams.get('error')).toBe('access_denied');

	// an unknown redirect is never followed
	// (in a new tab: the old one is still failing to load the made-up callback)
	authorize.searchParams.set('redirect_uri', 'https://evil.example/cb');
	const tab = await page.context().newPage();
	await tab.goto(authorize.toString());
	await expect(tab.getByRole('heading', { name: 'Deze koppeling werkt niet' })).toBeVisible();
	await api.dispose();
});

test('forms from another site are still refused', async ({ playwright, baseURL }) => {
	const api = await playwright.request.newContext({ baseURL });
	const res = await api.post('/login', {
		headers: { origin: 'https://evil.example' },
		form: { family: 'x', pin: 'y' }
	});
	expect(res.status()).toBe(403);
	await api.dispose();
});

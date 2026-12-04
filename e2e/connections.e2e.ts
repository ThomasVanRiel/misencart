import { expect, test } from '@playwright/test';

const ACCEPT = 'application/json, text/event-stream';

test('creates an agent token, shows it once, uses it on /mcp and revokes it', async ({
	page,
	playwright,
	baseURL
}) => {
	const label = `Claude ${Math.random().toString(36).slice(2, 6)}`;
	await page.goto('/settings');
	await page.getByRole('link', { name: /Koppelingen/ }).click();
	await expect(page.getByRole('heading', { name: 'Koppelingen', exact: true })).toBeVisible();
	await expect(page.getByText('Eerlijk is eerlijk')).toBeVisible();
	// assistants that sign in (OAuth) only need the address
	await expect(page.getByLabel('Adres van de MCP-server')).toHaveValue(/\/mcp$/);

	await page.getByLabel('Naam', { exact: true }).fill(label);
	await page.getByLabel(/Lezen en toevoegen/).check();
	await page.getByRole('button', { name: 'Koppeling maken' }).click();
	const tokenField = page.getByLabel('Sleutel');
	await expect(tokenField).toHaveValue(/^mc_\d+_[\w-]{43}$/);
	const token = await tokenField.inputValue();
	await expect(page.getByLabel('Header', { exact: true })).toHaveValue(`api-key: ${token}`);
	await expect(page.getByText(/GET .*\/api\/summary/)).toBeVisible();
	await expect(page.getByText('Lezen en toevoegen ·')).toBeVisible();

	// a cookie-less client with the token header (Claude Code can't set Authorization)
	const api = await playwright.request.newContext({ baseURL });
	const rpc = (body: object, auth: Record<string, string> = { 'api-key': token }) =>
		api.post('/mcp', {
			headers: { ...auth, accept: ACCEPT, 'content-type': 'application/json' },
			data: body
		});
	const list = await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
	expect(list.status()).toBe(200);
	const names = ((await list.json()) as { result: { tools: { name: string }[] } }).result.tools.map(
		(t) => t.name
	);
	expect(names).toContain('add_items');
	expect(names).not.toContain('remove_entry');
	const viaBearer = await rpc(
		{ jsonrpc: '2.0', id: 5, method: 'tools/list', params: {} },
		{ authorization: `Bearer ${token}` }
	);
	expect(viaBearer.status()).toBe(200);

	const product = `Mcpthee ${label.slice(-4)}`;
	const added = await rpc({
		jsonrpc: '2.0',
		id: 2,
		method: 'tools/call',
		params: { name: 'add_items', arguments: { text: product, create_new: true } }
	});
	expect(added.status()).toBe(200);
	await page.goto('/');
	await expect(page.getByRole('button', { name: `${product} bewerken` })).toBeVisible();

	// voice assistants without MCP: plain text in, a sentence to read out
	const voice = await api.post('/api/add', {
		headers: { 'api-key': token, 'content-type': 'text/plain' },
		data: `Spraakkaas ${label.slice(-4)}`
	});
	expect(voice.status()).toBe(200);
	expect(((await voice.json()) as { speech: string }).speech).toMatch(/op de lijst gezet/);
	// a cookie session doesn't work there
	const voiceWithCookie = await page.request.post('/api/add', {
		headers: { 'content-type': 'application/json' },
		data: { text: 'melk' }
	});
	expect(voiceWithCookie.status()).toBe(401);

	// shown once: gone after reloading the page
	await page.goto('/connections');
	await expect(page.getByLabel('Sleutel')).toBeHidden();

	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: `${label} intrekken` }).click();
	await expect(page.getByRole('button', { name: `${label} intrekken` })).toBeHidden();

	const after = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} });
	expect(after.status()).toBe(401);
	expect(
		(await api.post('/api/add', { headers: { 'api-key': token }, data: { text: 'melk' } })).status()
	).toBe(401);
	// a cookie session is not accepted on /mcp
	const withCookie = await page.request.post('/mcp', {
		headers: { accept: ACCEPT, 'content-type': 'application/json' },
		data: { jsonrpc: '2.0', id: 4, method: 'tools/list', params: {} }
	});
	expect(withCookie.status()).toBe(401);
	await api.dispose();
});

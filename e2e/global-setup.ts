import { request, type FullConfig } from '@playwright/test';

export const PIN = '24681012';
export const FAMILY = 'Familie Test';
export const ADMIN_PASSWORD = 'admin-wachtwoord-1';
export const SETUP_CODE = 'E2ETEST1';
export const STORAGE_STATE = 'test-results/.auth/state.json';

/** Fresh database: choose the household PIN once and keep the session for all tests. */
export default async function globalSetup(config: FullConfig) {
	const baseURL = config.projects[0].use.baseURL!;
	const ctx = await request.newContext({
		baseURL,
		// like the tests' browser (nl-BE): the family is created Dutch, its names in Dutch
		extraHTTPHeaders: { origin: baseURL, accept: 'text/html', 'accept-language': 'nl-BE' }
	});
	const res = await ctx.post('/setup', {
		form: { code: SETUP_CODE, family: FAMILY, pin: PIN, repeat: PIN, name: 'Tester' },
		maxRedirects: 0
	});
	if (res.status() !== 303) throw new Error(`setup failed: ${res.status()} ${await res.text()}`);
	const admin = await ctx.post('/admin/setup', {
		form: { code: SETUP_CODE, password: ADMIN_PASSWORD, repeat: ADMIN_PASSWORD },
		maxRedirects: 0
	});
	if (admin.status() !== 303) throw new Error(`admin setup failed: ${admin.status()}`);
	await ctx.storageState({ path: STORAGE_STATE });
	await ctx.dispose();
}

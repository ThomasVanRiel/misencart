import { expect, test } from '@playwright/test';
import { FAMILY, PIN } from './global-setup';

// A device that has never signed in.
test.use({ storageState: { cookies: [], origins: [] } });

test('setup is closed once the PIN exists', async ({ page }) => {
	await page.goto('/setup');
	await expect(page).toHaveURL(/\/login$/);
});

test('the app and the API require signing in', async ({ page, request }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/login$/);
	await page.goto('/week');
	await expect(page).toHaveURL(/\/login$/);

	const api = await request.post('/api/mutations', {
		data: { mutations: [] },
		headers: { 'content-type': 'application/json' }
	});
	expect(api.status()).toBe(401);
	expect((await request.get('/api/stream')).status()).toBe(401);
	expect((await request.get('/health')).status()).toBe(200);
});

test('the welcome page explains the app without signing in', async ({ page }) => {
	await page.goto('/login');
	await page.getByRole('link', { name: 'Wat is MiseEnCart?' }).click();
	await expect(page).toHaveURL(/\/welcome$/);
	await expect(page.getByRole('heading', { name: 'Boodschappen, samen geregeld.' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Android (Chrome)' })).toBeVisible();
	await expect(
		page.getByText(/Vraag een uitnodiging aan wie je deze pagina stuurde/)
	).toBeVisible();
	await page.getByRole('link', { name: 'Al een gezin? Aanmelden' }).click();
	await expect(page).toHaveURL(/\/login$/);
});

test('signs in with the PIN, picks a name, and shows it on the list', async ({ page }) => {
	await page.goto('/login');
	await page.getByLabel('Naam van je gezin').fill(FAMILY.toLowerCase());
	await page.getByLabel('Gezinscode').fill('00000000');
	await page.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(page.getByRole('alert')).toHaveText('Gezinsnaam of code klopt niet.');

	await page.getByLabel('Gezinscode').fill(PIN);
	await page.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(page.getByRole('heading', { name: 'Wie ben je?' })).toBeVisible();

	const name = `Lies${Math.random().toString(36).slice(2, 6)}`;
	await page.getByLabel('Iemand anders').fill(name);
	await page.getByRole('button', { name: 'Dat ben ik' }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();

	const product = `Wie${Math.random().toString(36).slice(2, 6)}`;
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(product);
	await field.press('Enter');
	await page.goBack();
	await expect(page.getByRole('button', { name: `${product} bewerken` })).toContainText(
		`Door ${name}`
	);

	// the round button with the initial leads to the settings
	const account = page.getByRole('link', { name: `Instellingen · ${name}` });
	await expect(account).toHaveText(name[0].toUpperCase());
	await account.click();
	await expect(page.getByText(`Je bent ${name}`)).toBeVisible();
	await expect(page.getByRole('link', { name: /Klantenkaarten/ })).toBeVisible();
	await page.getByRole('button', { name: 'Afmelden op dit toestel' }).click();
	await expect(page).toHaveURL(/\/login$/);
	await page.goto('/');
	await expect(page).toHaveURL(/\/login$/);
});

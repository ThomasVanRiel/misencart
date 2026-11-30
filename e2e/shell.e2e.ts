import { expect, test } from '@playwright/test';

test('opens on the list with both lists from the database', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1, name: 'Boodschappenlijst' })).toBeVisible();
	await expect(page.getByRole('tab', { name: 'Wekelijks' })).toHaveAttribute(
		'aria-selected',
		'true'
	);
	await page.getByRole('tab', { name: 'Grote inkoop' }).click();
	await expect(page.getByRole('tab', { name: 'Grote inkoop' })).toHaveAttribute(
		'aria-selected',
		'true'
	);
});

test('tab bar navigates between Week, Lijst and Recepten', async ({ page }) => {
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Hoofdmenu' });

	await nav.getByRole('link', { name: 'Week' }).click();
	await expect(page).toHaveURL(/\/week$/);
	await expect(nav.getByRole('link', { name: 'Week' })).toHaveAttribute('aria-current', 'page');

	await nav.getByRole('link', { name: 'Recepten' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Recepten' })).toBeVisible();

	await nav.getByRole('link', { name: 'Lijst' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Boodschappenlijst' })).toBeVisible();
});

test('+ opens the add sheet; back closes it without leaving the page', async ({ page }) => {
	await page.goto('/week');
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();

	const sheet = page.getByRole('dialog', { name: 'Toevoegen' });
	await expect(sheet).toBeVisible();
	await expect(sheet.getByRole('searchbox')).toBeFocused();

	await page.goBack();
	await expect(sheet).toBeHidden();
	await expect(page).toHaveURL(/\/week$/);
});

test('Escape and Klaar close the add sheet', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Product of recept toevoegen…' }).click();
	const sheet = page.getByRole('dialog', { name: 'Toevoegen' });
	await expect(sheet).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();

	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	await sheet.getByRole('button', { name: 'Klaar' }).click();
	await expect(sheet).toBeHidden();
});

test('touch targets in the tab bar are at least 44 px', async ({ page }) => {
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Hoofdmenu' });
	for (const el of await nav.locator('a, button').all()) {
		const box = await el.boundingBox();
		expect(box?.height).toBeGreaterThanOrEqual(44);
		expect(box?.width).toBeGreaterThanOrEqual(44);
	}
});

test('health endpoint reports ok', async ({ request }) => {
	const res = await request.get('/health');
	expect(res.status()).toBe(200);
	expect(await res.json()).toEqual({ status: 'ok' });
});

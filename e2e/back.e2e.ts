import { expect, test } from '@playwright/test';

// Back links on Instellingen and its subpages must not loop (Producten ⇄ Instellingen).
test('back from Producten and Instellingen returns to the main screen', async ({ page }) => {
	await page.goto('/week');
	await expect(page.getByRole('heading', { name: 'Deze week' })).toBeVisible();
	await page
		.getByRole('link', { name: /instellingen/i })
		.first()
		.click();
	await expect(page.getByRole('heading', { name: 'Instellingen' })).toBeVisible();
	await page.getByRole('link', { name: /Producten opruimen/ }).click();
	await expect(page.getByRole('heading', { name: 'Producten opruimen' })).toBeVisible();

	await page.getByRole('link', { name: '‹ Instellingen' }).click();
	await expect(page.getByRole('heading', { name: 'Instellingen' })).toBeVisible();
	await page.getByRole('link', { name: '‹ Terug' }).click();
	await expect(page.getByRole('heading', { name: 'Deze week' })).toBeVisible();
});

test('Producten opened directly goes back to Instellingen, then to the list', async ({ page }) => {
	await page.goto('/products');
	await page.getByRole('link', { name: '‹ Instellingen' }).click();
	await expect(page.getByRole('heading', { name: 'Instellingen' })).toBeVisible();
	await page.getByRole('link', { name: '‹ Terug' }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
});

import { expect, test } from '@playwright/test';

test('adds a loyalty card and shows it as a barcode', async ({ page }) => {
	const name = `Xtra${Math.random().toString(36).slice(2, 6)}`;
	await page.goto('/cards');
	await expect(page.getByRole('heading', { name: 'Klantenkaarten' })).toBeVisible();
	await page.getByRole('button', { name: '+ Kaart toevoegen' }).click();
	await page.getByLabel('Naam').fill(name);
	await page.getByLabel('Code of nummer').fill('4006381333932'); // wrong check digit
	await page.getByLabel('EAN-13 (13 cijfers)').check();
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('alert')).toContainText('EAN-13');
	await page.getByLabel('Code of nummer').fill('400638133393'); // check digit added
	await page.getByRole('button', { name: 'Bewaren' }).click();

	const card = page.getByRole('img', { name });
	await expect(card).toBeVisible();
	await expect(page.getByText('4006381333931')).toBeVisible();

	// QR codes too
	await page.getByRole('button', { name: '+ Kaart toevoegen' }).click();
	await page.getByLabel('Naam').fill(`${name} bon`);
	await page.getByLabel('Code of nummer').fill('PROMO-2026');
	await page.getByLabel('QR-code').check();
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('img', { name: `${name} bon` })).toBeVisible();

	// remove the QR one again
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Bewerken' }).click();
	await page.getByRole('button', { name: `${name} bon verwijderen` }).click();
	await expect(page.getByRole('img', { name: `${name} bon` })).toBeHidden();
});

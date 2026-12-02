import { expect, test } from '@playwright/test';

test.describe('a browser that asks for English', () => {
	test.use({ locale: 'en-GB' });

	test('gets English until Taal picks another language', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('html')).toHaveAttribute('lang', 'en');
		await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();

		await page.goto('/settings');
		const group = page.getByRole('radiogroup', { name: 'Language' });
		await expect(group.getByRole('radio', { name: 'English' })).toHaveAttribute(
			'aria-checked',
			'true'
		);

		// French: rendered by the server and hydrated, also on the next page
		// a click before hydration does nothing; try again until the page reloads in French
		await expect(async () => {
			await group.getByRole('radio', { name: 'Français' }).click();
			await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible({ timeout: 1000 });
		}).toPass();
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
		await page.goto('/week');
		await expect(page.getByRole('heading', { name: 'Cette semaine' })).toBeVisible();
		await expect(page.getByText(/^Semaine \d+ · \d+ \S+ – \d+ \S+$/)).toBeVisible();

		// and back to Dutch, whatever the browser says
		await page.goto('/settings');
		await page
			.getByRole('radiogroup', { name: 'Langue' })
			.getByRole('radio', { name: 'Nederlands' })
			.click();
		await expect(page.getByRole('heading', { name: 'Instellingen' })).toBeVisible();
		await page.reload();
		await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
	});
});

test('URLs are in the device language, and every language opens', async ({ page }) => {
	// a Dutch device writes Dutch links
	await page.goto('/');
	await page
		.getByRole('navigation', { name: 'Hoofdmenu' })
		.getByRole('link', { name: 'Recepten' })
		.click();
	await expect(page).toHaveURL(/\/recepten$/);

	// a French link, as shared from a French phone: opens in Dutch, with the right tab current
	await page.goto('/recettes');
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();
	await expect(
		page.getByRole('navigation', { name: 'Hoofdmenu' }).getByRole('link', { name: 'Recepten' })
	).toHaveAttribute('aria-current', 'page');

	// and the English paths from before keep working
	await page.goto('/settings');
	await expect(page.getByRole('heading', { name: 'Instellingen' })).toBeVisible();
	await page.goto('/semaine');
	await expect(page.getByRole('heading', { name: 'Deze week' })).toBeVisible();
});

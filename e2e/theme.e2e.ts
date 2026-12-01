import { expect, test } from '@playwright/test';

const theme = (page: import('@playwright/test').Page) =>
	page.evaluate(() => document.documentElement.dataset.theme);

test('Weergave overrides the system setting on this device', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/settings');
	const group = page.getByRole('radiogroup', { name: 'Weergave' });

	// Automatisch follows the system
	await expect(group.getByRole('radio', { name: 'Automatisch' })).toHaveAttribute(
		'aria-checked',
		'true'
	);
	expect(await theme(page)).toBe('dark');

	// Licht wins over a dark system, also after a reload
	await group.getByRole('radio', { name: 'Licht' }).click();
	expect(await theme(page)).toBe('light');
	await page.reload();
	expect(await theme(page)).toBe('light');
	await expect(group.getByRole('radio', { name: 'Licht' })).toHaveAttribute('aria-checked', 'true');

	// Donker wins over a light system
	await page.emulateMedia({ colorScheme: 'light' });
	await group.getByRole('radio', { name: 'Donker' }).click();
	expect(await theme(page)).toBe('dark');
	await page.goto('/');
	expect(await theme(page)).toBe('dark');
	await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1F2A22');

	// back to Automatisch: follows the system again, live
	await page.goto('/settings');
	await group.getByRole('radio', { name: 'Automatisch' }).click();
	expect(await theme(page)).toBe('light');
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect.poll(() => theme(page)).toBe('dark');
});

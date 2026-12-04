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

test('Kleur picks the accent on this device; Groen goes back to the server default', async ({
	page
}) => {
	const accent = () => page.evaluate(() => document.documentElement.dataset.accent);
	const fill = () =>
		page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--c-primary-fill').trim()
		);
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/settings');
	const group = page.getByRole('radiogroup', { name: 'Kleur' });
	await expect(group.getByRole('radio', { name: 'Groen' })).toHaveAttribute('aria-checked', 'true');
	expect(await accent()).toBe('green');

	await group.getByRole('radio', { name: 'Blauw' }).click();
	expect(await accent()).toBe('blue');
	expect(await fill()).toBe('#3f6da7');
	await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#EFF3FA');

	// applied before the first paint on every page
	await page.goto('/');
	expect(await accent()).toBe('blue');
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.reload();
	await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#202731');

	await page.goto('/settings');
	await group.getByRole('radio', { name: 'Groen' }).click();
	expect(await accent()).toBe('green');
	expect(await page.evaluate(() => localStorage.getItem('misencart:accent'))).toBeNull();
});

import { expect, type Browser, type Page } from '@playwright/test';

/**
 * A fresh family of its own, for tests that need a meal to stay waiting on Nakijken: in the
 * shared test family any other test that confirms Nakijken checks every waiting meal at once.
 * `admin` is a page of the default (admin-signed-in) context; returns a page signed in to the
 * new family.
 */
export async function ownFamily(admin: Page, browser: Browser): Promise<Page> {
	await admin.goto('/admin');
	await admin.getByRole('button', { name: 'Uitnodiging maken' }).click();
	const link = await admin.getByRole('textbox', { name: 'Uitnodiging maken' }).inputValue();

	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		isMobile: true,
		hasTouch: true,
		storageState: { cookies: [], origins: [] }
	});
	const page = await context.newPage();
	await page.goto(link);
	await page
		.getByLabel('Naam van je gezin')
		.fill(`Gezin ${Math.random().toString(36).slice(2, 8)}`);
	await page.getByLabel('Gezinscode (minstens 8 tekens)').fill('eigen-1234');
	await page.getByLabel('Herhaal de gezinscode').fill('eigen-1234');
	await page.getByLabel('Jouw naam').fill('Tester');
	await page.getByRole('button', { name: 'Starten' }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	return page;
}

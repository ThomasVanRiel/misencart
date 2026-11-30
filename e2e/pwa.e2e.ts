import { expect, test } from '@playwright/test';

test('serves the manifest and icons', async ({ request }) => {
	const manifest = await request.get('/manifest.webmanifest');
	expect(manifest.ok()).toBe(true);
	const json = (await manifest.json()) as { icons: { src: string }[]; display: string };
	expect(json.display).toBe('standalone');
	for (const icon of json.icons) expect((await request.get(icon.src)).ok()).toBe(true);
});

test('reopens the list without signal once it has been visited', async ({ page, context }) => {
	await page.goto('/');
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	// a second load goes through the now-active service worker and is cached
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await page.waitForTimeout(300);

	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await context.setOffline(false);
});

import { expect, test, type Page } from '@playwright/test';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;

/** Each test shops on its own list tab state; use the bulk list to avoid other tests' items. */
async function startShopping(page: Page) {
	await page.getByRole('button', { name: /Start met winkelen|Verder winkelen/ }).click();
	await expect(page.getByRole('heading', { name: 'In de winkel' })).toBeVisible();
}

async function prepare(page: Page, names: string[]) {
	await page.goto('/');
	await page.getByRole('tab', { name: /Grote inkoop/ }).click();
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(names.join(', '));
	await field.press('Enter');
	await page.goBack();
	for (const n of names)
		await expect(page.getByRole('button', { name: `${n} bewerken` })).toBeVisible();
}

// Shop tests share the bulk list and its single open trip: run them one after another.
test.describe.configure({ mode: 'serial' });

test('shops: tick in place, not bought with a reason, finish', async ({ page }) => {
	const [a, b, c] = [unique('Rijstx'), unique('Bonenx'), unique('Zeepx')];
	await prepare(page, [a, b, c]);

	await startShopping(page);
	await expect(page.getByRole('navigation', { name: 'Hoofdmenu' })).toBeHidden();

	await page.getByRole('button', { name: `${a} afvinken` }).click();
	const ticked = page.getByRole('button', { name: `${a} terugzetten` });
	await expect(ticked).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByText(/in de kar/)).toContainText('1 in de kar');

	// keyboard path for "niet gekocht"
	await page.getByRole('button', { name: `${b}: niet gekocht` }).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByText('Niet gekocht · blijft op de lijst')).toBeVisible();
	await page.getByRole('button', { name: 'Te duur' }).click();
	await expect(page.getByRole('button', { name: 'Te duur' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	await page.getByRole('button', { name: 'Klaar met winkelen' }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await expect(page.getByRole('button', { name: `${a} bewerken` })).toBeHidden();
	await expect(page.getByRole('button', { name: `${b} bewerken` })).toContainText(
		'niet gekocht: te duur'
	);
	await expect(page.getByRole('button', { name: `${c} bewerken` })).toBeVisible();
});

test('swipe left marks "niet gekocht"; Ongedaan brings it back', async ({ page }) => {
	const name = unique('Swipe');
	await prepare(page, [name]);
	await startShopping(page);

	// Swipe with pointer events on the row (only relative movement matters).
	const row = page.getByRole('button', { name: `${name} afvinken` });
	const pointer = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientY: 100 };
	await row.dispatchEvent('pointerdown', { ...pointer, clientX: 340 });
	for (const x of [320, 280, 240, 200])
		await row.dispatchEvent('pointermove', { ...pointer, clientX: x });
	await row.dispatchEvent('pointerup', { ...pointer, clientX: 200 });
	await expect(page.getByText('Niet gekocht · blijft op de lijst')).toBeVisible();

	await page.getByRole('button', { name: 'Ongedaan', exact: true }).click();
	await expect(page.getByRole('button', { name: `${name} afvinken` })).toHaveAttribute(
		'aria-pressed',
		'false'
	);
	await page.getByRole('button', { name: 'Klaar met winkelen' }).click();
});

test('ticks made without signal are kept and sent later', async ({ page, context, browser }) => {
	const name = unique('Offline');
	await prepare(page, [name]);
	await startShopping(page);

	await context.setOffline(true);
	await page.getByRole('button', { name: `${name} afvinken` }).click();
	await expect(page.getByRole('button', { name: `${name} terugzetten` })).toBeVisible();
	await expect(page.getByText('Geen verbinding')).toBeVisible({ timeout: 10_000 });

	await context.setOffline(false);
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect(page.getByText('Geen verbinding')).toBeHidden({ timeout: 10_000 });

	// another phone sees it ticked
	const other = await browser.newPage({
		storageState: await context.storageState(),
		viewport: { width: 390, height: 844 }
	});
	await other.goto('/shop');
	await expect(other.getByRole('button', { name: `${name} terugzetten` })).toBeVisible();
	await other.close();
	await page.getByRole('button', { name: 'Klaar met winkelen' }).click();
});

test('a queued tick survives closing the tab', async ({ page, context }) => {
	const name = unique('Herstel');
	await prepare(page, [name]);
	await startShopping(page);

	await context.setOffline(true);
	await page.getByRole('button', { name: `${name} afvinken` }).click();
	// give IndexedDB a moment, then close the tab while still offline
	await page.waitForTimeout(300);
	await page.close();
	await context.setOffline(false);

	const again = await context.newPage();
	await again.goto('/shop');
	await expect(again.getByRole('button', { name: `${name} terugzetten` })).toBeVisible({
		timeout: 10_000
	});
	await again.getByRole('button', { name: 'Klaar met winkelen' }).click();
});

test('dates: long-press to add one; next time ticking offers the chips', async ({ page }) => {
	const name = unique('Gehakt');
	await prepare(page, [name]);
	await startShopping(page);

	// long press
	const row = page.getByRole('button', { name: `${name} afvinken` });
	const pointer = {
		pointerId: 1,
		pointerType: 'touch',
		isPrimary: true,
		button: 0,
		clientX: 200,
		clientY: 100
	};
	await row.dispatchEvent('pointerdown', pointer);
	await page.waitForTimeout(700);
	await row.dispatchEvent('pointerup', pointer);
	await expect(page.getByText('Houdbaar tot? Optioneel', { exact: true })).toBeVisible();
	const chip = page.getByRole('button', { name: /^(ma|di|wo|do|vr|za|zo) \d+\/\d+$/ }).first();
	await chip.click();
	await expect(chip).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Ten minste houdbaar' }).click();

	// further out: the day wheel (keyboard: arrow keys on the listbox)
	await page.getByRole('button', { name: 'Datum…' }).click();
	const wheel = page.getByRole('listbox', { name: `Datum voor ${name}` });
	await expect(wheel).toBeVisible();
	await wheel.focus();
	for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
	await expect(wheel.getByRole('option', { selected: true })).toHaveText(/^\w\w \d+\/\d+$/);
	const picked = (await wheel.getByRole('option', { selected: true }).textContent())!.trim();
	await page.waitForTimeout(600); // commits when scrolling settles
	await page.getByRole('button', { name: 'Klaar', exact: true }).click();
	// reopen with a long press: the picked date is the current one
	await row.dispatchEvent('pointerdown', pointer);
	await page.waitForTimeout(700);
	await row.dispatchEvent('pointerup', pointer);
	await expect(page.getByRole('button', { name: picked, exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.getByRole('button', { name: 'Klaar', exact: true }).click();
	await page.getByRole('button', { name: `${name} afvinken` }).click();
	await page.getByRole('button', { name: 'Klaar met winkelen' }).click();

	// next week: same product again
	await prepare(page, [name]);
	await startShopping(page);
	await page.getByRole('button', { name: `${name} afvinken` }).click();
	await expect(page.getByText(/gevraagd omdat je dit vorige keer ook invulde/)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Ten minste houdbaar' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.getByRole('button', { name: 'Klaar met winkelen' }).click();
});

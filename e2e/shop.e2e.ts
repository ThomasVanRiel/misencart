import { expect, test, type Page } from '@playwright/test';
import { FAMILY, PIN } from './global-setup';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;

/** Each test shops on its own list tab state; use the bulk list to avoid other tests' items. */
async function startShopping(page: Page) {
	await page.getByRole('button', { name: /Start met winkelen|Verder winkelen/ }).click();
	await expect(page.getByRole('heading', { name: 'In de winkel' })).toBeVisible();
}

/** "Klaar met winkelen" ends the trip and shows the loyalty cards. */
async function finish(page: Page) {
	await page.getByRole('button', { name: 'Klaar met winkelen' }).click();
	await expect(page.getByRole('heading', { name: 'Klaar met winkelen' })).toBeVisible();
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

	await finish(page);
	await expect(page.getByText('1 product gekocht')).toBeVisible();
	await page.getByRole('link', { name: 'Naar de lijst' }).click();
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
	await finish(page);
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
	await finish(page);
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
	await finish(again);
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
	// just opening it sets nothing
	await page.waitForTimeout(500);
	await expect(page.getByRole('button', { name: 'Geen datum' })).toBeHidden();

	// pick a day on the wheel (keyboard: arrow keys on the listbox)
	const wheel = page.getByRole('listbox', { name: `Datum voor ${name}` });
	await wheel.focus();
	for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
	const picked = (await wheel.getByRole('option', { selected: true }).textContent())!.trim();
	expect(picked).toMatch(/^\w\w \d+\/\d+$/);
	await page.waitForTimeout(600); // commits when scrolling settles
	await expect(page.getByRole('button', { name: 'Geen datum' })).toBeVisible();
	await page.getByRole('button', { name: 'Ten minste houdbaar' }).click();
	await page.getByRole('button', { name: 'Klaar', exact: true }).click();

	// reopen with a long press: the wheel shows the picked day
	await row.dispatchEvent('pointerdown', pointer);
	await page.waitForTimeout(700);
	await row.dispatchEvent('pointerup', pointer);
	await expect(wheel.getByRole('option', { selected: true })).toHaveText(picked);
	await page.getByRole('button', { name: 'Klaar', exact: true }).click();
	await page.getByRole('button', { name: `${name} afvinken` }).click();
	await finish(page);

	// next week: same product again
	await prepare(page, [name]);
	await startShopping(page);
	await page.getByRole('button', { name: `${name} afvinken` }).click();
	await expect(page.getByText(/gevraagd omdat je dit vorige keer ook invulde/)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Ten minste houdbaar' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await finish(page);
});

test('adds something while shopping; additions by others show up marked new', async ({
	page,
	browser
}) => {
	const own = unique('Tiramisu');
	await prepare(page, [unique('Basis')]);
	await startShopping(page);

	// impulse buy from the shop itself
	await page.getByRole('button', { name: 'Iets toevoegen' }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(own);
	await field.press('Enter');
	await page.goBack();
	await expect(page.getByRole('button', { name: `${own} afvinken` })).toContainText('nieuw');

	// someone at home adds something
	// a second phone, signed in separately
	const otherContext = await browser.newContext({
		viewport: { width: 390, height: 844 },
		storageState: { cookies: [], origins: [] }
	});
	const other = await otherContext.newPage();
	await other.goto('/login');
	await other.getByLabel('Naam van je gezin').fill(FAMILY);
	await other.getByLabel('Gezinscode').fill(PIN);
	await other.getByRole('button', { name: 'Aanmelden' }).click();
	await other.getByLabel(/Iemand anders|Jouw naam/).fill('Lies');
	await other.getByRole('button', { name: 'Dat ben ik' }).click();
	await other.getByRole('tab', { name: /Grote inkoop/ }).click();
	const theirs = unique('Melkje');
	await other.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const otherField = other.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await otherField.fill(theirs);
	await otherField.press('Enter');

	await expect(page.getByText(`Lies zette ${theirs} op de lijst`)).toBeVisible({ timeout: 5_000 });
	await expect(page.getByRole('button', { name: `${theirs} afvinken` })).toContainText('nieuw');
	await otherContext.close();
	await finish(page);
});

test('shops: add a different shop, switch back; a card of the other shop moves the trip', async ({
	page
}) => {
	const [delhaize, colruyt, card] = [unique('Delhaize'), unique('Colruyt'), unique('Plus')];
	const item = unique('Koffie');
	await prepare(page, [item]);
	await startShopping(page);

	// one shop so far: just a quiet link
	await page.getByRole('button', { name: 'Andere winkel?' }).click();
	const add = page.getByRole('dialog', { name: 'Andere winkel' });
	await add.getByLabel('Waar ben je?').fill(delhaize);
	await add.getByLabel(/hoe heet je gewone winkel/).fill(colruyt);
	await add.getByRole('button', { name: 'Bewaren' }).click();
	const chip = (shop: string) => page.getByRole('button', { name: `Winkel: ${shop}. Wijzigen` });
	await expect(chip(delhaize)).toBeVisible();

	// back to the usual shop
	await chip(delhaize).click();
	const pick = page.getByRole('dialog', { name: 'In welke winkel?' });
	await expect(pick.getByRole('button', { name: delhaize, exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await pick.getByRole('button', { name: colruyt, exact: true }).click();
	await expect(chip(colruyt)).toBeVisible();

	// a loyalty card that belongs to the other shop
	await page.getByRole('link', { name: 'Kaarten' }).click();
	await page.getByRole('button', { name: '+ Kaart toevoegen' }).click();
	await page.getByLabel('Naam', { exact: true }).fill(card);
	await page.getByLabel('Code of nummer').fill('12345');
	await page.getByLabel(delhaize).check();
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('img', { name: card })).toBeVisible();
	await page.goBack();

	await page.getByRole('button', { name: `${item} afvinken` }).click();
	await finish(page);
	// folded: the trip was in the other shop; showing the card says it was there after all
	await page.getByRole('button', { name: `${card} tonen` }).click();
	await expect(page.getByRole('img', { name: card })).toBeVisible();
	await expect(page.getByText(`Ronde verplaatst naar ${delhaize}`)).toBeVisible();
});

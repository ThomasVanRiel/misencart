import { expect, test, type Page } from '@playwright/test';

/** Unique product names so parallel tests sharing one database don't collide. */
const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;

async function openAdd(page: Page) {
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Toevoegen' });
	await expect(sheet).toBeVisible();
	return sheet;
}

const list = (page: Page) => page.getByRole('tabpanel');
const row = (page: Page, name: string) =>
	list(page).getByRole('button', { name: `${name} bewerken` });

test.beforeEach(async ({ page }) => {
	await page.goto('/');
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
});

test('adds a new product with Enter, then merges amounts with a typo', async ({ page }) => {
	const name = unique('Kweepeer');
	const sheet = await openAdd(page);
	const field = sheet.getByRole('textbox');

	await field.fill(`6 ${name.toLowerCase()}`);
	await expect(
		sheet.getByText(`+ “${name.toLowerCase()}” als nieuw product aanmaken`)
	).toBeVisible();
	await field.press('Enter');
	await expect(field).toHaveValue('');
	await expect(page.getByRole('status').or(page.getByText(`${name} toegevoegd`))).toBeVisible();

	// typo: one letter doubled
	const typo = name.toLowerCase().replace('kwee', 'kweee');
	await field.fill(`${typo} 2`);
	const top = sheet.getByRole('listitem').first();
	await expect(top).toContainText(name);
	await expect(top).toContainText('Staat al op de lijst ×6 → wordt ×8');
	await field.press('Enter');

	await page.goBack();
	await expect(row(page, name)).toContainText('×8');
});

test('adds several products at once and undoes them', async ({ page }) => {
	const a = unique('Appelx');
	const b = unique('Bessenx');
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(`${a}, 2 ${b}`);
	await sheet.getByRole('button', { name: '2 producten toevoegen' }).click();
	await page.goBack();

	await expect(row(page, a)).toBeVisible();
	await expect(row(page, b)).toContainText('×2');

	await page.getByRole('button', { name: 'Ongedaan maken' }).click();
	await expect(row(page, a)).toBeHidden();
	await expect(row(page, b)).toBeHidden();
});

test('pastes a whole list', async ({ page }) => {
	const a = unique('Pastaa');
	const b = unique('Pestoo');
	const sheet = await openAdd(page);
	const field = sheet.getByRole('textbox');
	await field.focus();
	await page.evaluate((text) => {
		const el = document.activeElement as HTMLTextAreaElement;
		const data = new DataTransfer();
		data.setData('text/plain', text);
		el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
		el.value = text;
		el.dispatchEvent(new Event('input', { bubbles: true }));
	}, `- ${a}\n- 500 g ${b}\n`);
	await expect(sheet.getByRole('button', { name: '2 producten toevoegen' })).toBeVisible();
	await field.press('Enter');
	await page.goBack();
	await expect(row(page, b)).toContainText('500 g');
});

test('ticks an entry off and brings it back with undo', async ({ page }) => {
	const name = unique('Tickje');
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(name);
	await sheet.getByRole('textbox').press('Enter');
	await page.goBack();

	await list(page)
		.getByRole('button', { name: `${name} afvinken` })
		.click();
	await expect(row(page, name)).toBeHidden();
	await page.getByRole('button', { name: 'Ongedaan maken' }).click();
	await expect(row(page, name)).toBeVisible();
});

test('edits the amount and removes an entry', async ({ page }) => {
	const name = unique('Wijzig');
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(name);
	await sheet.getByRole('textbox').press('Enter');
	await page.goBack();

	await row(page, name).click();
	const entry = page.getByRole('dialog', { name });
	await entry.getByRole('textbox', { name: 'Hoeveelheid' }).fill('kopjes');
	await entry.getByRole('button', { name: 'Opslaan' }).click();
	await expect(entry.getByText('Dat begrijp ik niet')).toBeVisible();
	await entry.getByRole('textbox', { name: 'Hoeveelheid' }).fill('600 g + 1 pak');
	await entry.getByRole('button', { name: 'Opslaan' }).click();
	await expect(row(page, name)).toContainText('600 g + 1 pak');

	await row(page, name).click();
	await page
		.getByRole('dialog', { name })
		.getByRole('button', { name: 'Van de lijst halen' })
		.click();
	await expect(row(page, name)).toBeHidden();
});

test('puts a removed entry back from "Recent verwijderd" after the toast is gone', async ({
	page
}) => {
	const name = unique('Terug');
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(`2 ${name}`);
	await sheet.getByRole('textbox').press('Enter');
	await page.goBack();

	await row(page, name).click();
	await page
		.getByRole('dialog', { name })
		.getByRole('button', { name: 'Van de lijst halen' })
		.click();
	await expect(row(page, name)).toBeHidden();
	await page.reload();

	await page.getByText(/Recent verwijderd/).click();
	await page.screenshot({ path: 'test-results/recent-removed.png' });
	await page.getByRole('button', { name: `${name} terugzetten op de lijst` }).click();
	await expect(row(page, name)).toContainText('2');
	await expect(page.getByRole('button', { name: `${name} terugzetten op de lijst` })).toBeHidden();
});

test('removes an entry with the cross or a swipe left, with undo', async ({ page }) => {
	const [crossed, swiped] = [unique('Kruis'), unique('Veeg')];
	const sheet = await openAdd(page);
	for (const name of [crossed, swiped]) {
		await sheet.getByRole('textbox').fill(name);
		await sheet.getByRole('textbox').press('Enter');
	}
	await page.goBack();

	await list(page)
		.getByRole('button', { name: `${crossed} van de lijst halen` })
		.click();
	await expect(row(page, crossed)).toBeHidden();
	await page.getByRole('button', { name: 'Ongedaan maken' }).click();
	await expect(row(page, crossed)).toBeVisible();

	const target = row(page, swiped);
	const pointer = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientY: 100 };
	await target.dispatchEvent('pointerdown', { ...pointer, clientX: 340 });
	for (const x of [320, 280, 240, 200])
		await target.dispatchEvent('pointermove', { ...pointer, clientX: x });
	await target.dispatchEvent('pointerup', { ...pointer, clientX: 200 });
	await expect(row(page, swiped)).toBeHidden();
	await expect(page.getByRole('dialog', { name: swiped })).toBeHidden();
	await expect(row(page, crossed)).toBeVisible();
});

test('adds to the list that is open (Grote inkoop)', async ({ page }) => {
	const name = unique('Wcpap');
	await page.getByRole('tab', { name: /Grote inkoop/ }).click();
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(name);
	await sheet.getByRole('textbox').press('Enter');
	await expect(page.getByText(`${name} toegevoegd aan Grote inkoop`)).toBeVisible();
	await page.goBack();
	await expect(row(page, name)).toBeVisible();
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	await expect(row(page, name)).toBeHidden();
});

test('suggests an existing product before creating a near-duplicate', async ({ page }) => {
	const name = unique('Rabarber');
	let sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(name);
	await sheet.getByRole('textbox').press('Enter');
	await page.goBack();
	await list(page)
		.getByRole('button', { name: `${name} afvinken` })
		.click();

	sheet = await openAdd(page);
	const typo = name.replace('Rabarber', 'Rabbarber').toLowerCase();
	await sheet.getByRole('textbox').fill(typo);
	await expect(sheet.getByRole('button', { name: `Bedoel je ${name}?` })).toBeVisible();
	// right under the top result, so the phone keyboard doesn't hide it
	await expect(
		sheet.getByRole('list', { name: 'Resultaten' }).getByRole('listitem').nth(1)
	).toContainText('als nieuw product aanmaken');
	await sheet.getByRole('button', { name: `Bedoel je ${name}?` }).click();
	await page.goBack();
	await expect(row(page, name)).toBeVisible();
});

test('shows changes from another phone live', async ({ page, browser }) => {
	const other = await browser.newPage({ viewport: { width: 390, height: 844 } });
	await other.goto('/');
	await other.getByRole('tab', { name: /Wekelijks/ }).click();

	const name = unique('Livee');
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(name);
	await sheet.getByRole('textbox').press('Enter');

	await expect(row(other, name)).toBeVisible({ timeout: 5_000 });
	await other.close();
});

test('shows the usual amount but adds without one', async ({ page }) => {
	const name = unique('Yoghurt');
	for (let i = 0; i < 2; i++) {
		const sheet = await openAdd(page);
		await sheet.getByRole('textbox').fill(`2 ${name}`);
		await sheet.getByRole('textbox').press('Enter');
		await page.goBack();
		await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
		await list(page)
			.getByRole('button', { name: `${name} afvinken` })
			.click();
		await expect(row(page, name)).toBeHidden();
	}
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(name.toLowerCase());
	await expect(sheet.getByRole('listitem').first()).toContainText('Meestal ×2');
	await sheet.getByRole('textbox').press('Enter');
	await page.goBack();
	await expect(row(page, name)).toBeVisible();
	await expect(row(page, name)).not.toContainText('×2');
});

test('groups the list by a category from the name, and picks another one', async ({ page }) => {
	const name = unique('Karnemelk');
	const sheet = await openAdd(page);
	await sheet.getByRole('textbox').fill(name);
	await sheet.getByRole('textbox').press('Enter');
	await page.goBack();
	await expect(page.getByRole('list', { name: 'Zuivel' })).toContainText(name);

	await row(page, name).click();
	const entry = page.getByRole('dialog', { name });
	const picker = entry.getByRole('radiogroup', { name: 'Categorie' });
	await expect(picker.getByRole('radio', { name: 'Zuivel' })).toBeChecked();
	await picker.getByRole('radio', { name: 'Bakspullen' }).click();
	await expect(picker.getByRole('radio', { name: 'Bakspullen' })).toBeChecked();

	// a new category on the spot
	const own = unique('Pannenkoek');
	await entry.getByRole('button', { name: '+ Nieuw' }).click();
	await entry.getByRole('textbox', { name: 'Naam van de categorie' }).fill(own);
	await entry.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	await expect(picker.getByRole('radio', { name: own })).toBeChecked();
	await page.goBack();
	await expect(page.getByRole('list', { name: own })).toContainText(name);
	await expect(page.getByRole('list', { name: 'Zuivel' })).not.toContainText(name);
});

test('orders the list by last added, remembered on this device', async ({ page }) => {
	const a = unique('Aardbeix');
	const z = unique('Zeewierx');
	const add = async (name: string) => {
		const sheet = await openAdd(page);
		await sheet.getByRole('textbox').fill(name);
		await sheet.getByRole('textbox').press('Enter');
		await expect(sheet.getByRole('textbox')).toHaveValue('');
		await page.goBack();
		await expect(row(page, name)).toBeVisible();
	};
	/** other tests add to this list too: only the order of these two counts */
	const order = async () => {
		const names = await list(page).locator('li .name').allInnerTexts();
		return names.map((n) => n.trim()).filter((n) => n.startsWith(a) || n.startsWith(z));
	};
	await add(a);
	await add(z);
	const picker = page.getByRole('combobox', { name: 'Volgorde' });
	await expect(picker).toHaveValue('category');
	await expect.poll(order).toEqual([a, z]);

	await picker.selectOption({ label: 'Laatst toegevoegd' });
	await expect.poll(order).toEqual([z, a]);
	await expect(list(page).getByRole('heading')).toHaveCount(0);

	await page.reload();
	await expect(picker).toHaveValue('added');
	await expect.poll(order).toEqual([z, a]);

	// adding it again brings it to the top
	await add(a);
	await expect.poll(order).toEqual([a, z]);

	await picker.selectOption({ label: 'Per categorie' });
	await expect(list(page).getByRole('heading').first()).toBeVisible();
	await expect.poll(order).toEqual([a, z]);
});

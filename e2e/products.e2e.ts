import { expect, test, type Page } from '@playwright/test';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 6)}`;

async function addToList(page: Page, text: string) {
	await page.goto('/');
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(text);
	// create new, never pick the near-duplicate
	await page.getByRole('button', { name: new RegExp(`als nieuw product aanmaken`) }).click();
	await page.goBack();
}

test('merges a typo duplicate, renames, aliases and removes products', async ({ page }) => {
	const base = unique('Rabarber');
	const Base = base[0].toUpperCase() + base.slice(1);
	const typo = base.replace('Rabarber', 'Rabbarber');
	const Typo = typo[0].toUpperCase() + typo.slice(1);
	await addToList(page, base);
	await addToList(page, `2 ${typo}`);

	await page.getByRole('link', { name: /^Instellingen/ }).click();
	await page.getByRole('link', { name: /Producten opruimen/ }).click();
	await expect(page.getByRole('heading', { name: 'Producten opruimen' })).toBeVisible();

	// suggested as duplicates
	const merge = page.getByRole('button', {
		name: new RegExp(`${Typo} en ${Base} samenvoegen|${Base} en ${Typo} samenvoegen`)
	});
	await expect(merge).toBeVisible();
	await merge.click();
	await expect(page.getByText(/samengevoegd met/)).toBeVisible();

	// one product left, the other name still finds it
	await page.getByRole('searchbox').fill(typo.toLowerCase());
	const rows = page.getByRole('button', { name: /: bewerken$/ });
	await expect(rows).toHaveCount(1);
	await rows.first().click();
	const sheet = page.getByRole('dialog');
	// the dropped name is now an alias of the kept product
	await expect(
		sheet.getByRole('button', { name: new RegExp(`(${typo}|${base}) weghalen`, 'i') })
	).toBeVisible();

	// can't remove while on the list
	await expect(sheet.getByRole('button', { name: 'Product verwijderen' })).toBeDisabled();

	// rename
	const renamed = unique('Rabarberstengels');
	await sheet.getByRole('textbox', { name: 'Naam', exact: true }).fill(renamed);
	await sheet.getByRole('button', { name: 'Bewaren', exact: true }).click();
	await expect(page.getByText('Naam aangepast')).toBeVisible();
	await page.keyboard.press('Escape');

	// the list shows one merged entry with the new name
	await page.goto('/');
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	const Renamed = renamed[0].toUpperCase() + renamed.slice(1);
	await expect(page.getByRole('button', { name: `${Renamed} bewerken` })).toBeVisible();
	await expect(page.getByRole('button', { name: `${Typo} bewerken` })).toBeHidden();
});

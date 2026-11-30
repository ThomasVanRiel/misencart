import { expect, test, type Page } from '@playwright/test';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;

async function createRecipe(page: Page, name: string, lines: string[]) {
	await page.goto('/recipes');
	await page.getByRole('link', { name: 'Nieuw recept' }).click();
	await page.getByLabel('Naam').fill(name);
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	for (const line of lines) {
		await adder.fill(line);
		await adder.press('Enter');
	}
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();
}

test('creates a recipe, adds it, checks the ingredients and lists them with the meal', async ({
	page
}) => {
	const recipe = unique('Curry');
	const meat = unique('Kipdij');
	const herb = unique('Korian');
	await createRecipe(page, recipe, [`600 g ${meat}`, `1 bosje ${herb}`, '300 g rijst']);

	// mark the herb optional
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	await page
		.getByRole('switch', { name: `${herb[0].toUpperCase()}${herb.slice(1)} is optioneel` })
		.click();
	await page.getByRole('button', { name: 'Bewaren' }).click();

	// add the recipe from the add sheet
	await page.getByRole('link', { name: 'Lijst' }).click();
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Toevoegen' });
	await sheet.getByRole('textbox').fill(recipe.toLowerCase());
	await expect(sheet.getByText('3 ingrediënten · daarna nakijken')).toBeVisible();
	await sheet.getByRole('textbox').press('Enter');

	// check screen
	await expect(page.getByRole('heading', { name: 'Ingrediënten nakijken' })).toBeVisible();
	const Meat = meat[0].toUpperCase() + meat.slice(1);
	const Herb = herb[0].toUpperCase() + herb.slice(1);
	await expect(page.getByRole('button', { name: new RegExp(Meat) })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(page.getByRole('button', { name: new RegExp(Herb) })).toHaveAttribute(
		'aria-pressed',
		'false'
	);
	await expect(page.getByRole('button', { name: new RegExp(Herb) })).toContainText(
		'Optioneel in het recept'
	);
	await expect(page.getByRole('button', { name: /Rijst/ })).toContainText('Meestal in huis');

	// rice ran out
	await page.getByRole('button', { name: /Rijst/ }).click();
	await expect(page.getByRole('button', { name: /Rijst/ })).toContainText(
		'Op — net door jou aangevinkt'
	);
	await page.getByRole('button', { name: /producten op de lijst zetten/ }).click();

	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	const meatRow = page.getByRole('button', { name: `${Meat} bewerken` });
	await expect(meatRow).toContainText('600 g');
	await expect(meatRow).toContainText(recipe);
	await expect(page.getByRole('button', { name: `${Herb} bewerken` })).toBeHidden();
});

test('a planned meal shows the banner until it is checked', async ({ page }) => {
	const recipe = unique('Soep');
	await createRecipe(page, recipe, [`3 ${unique('Prei')}`]);
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	await page.getByRole('button', { name: 'Op de lijst zetten' }).click();
	await expect(page.getByRole('heading', { name: 'Ingrediënten nakijken' })).toBeVisible();

	// leave without checking: the list reminds you
	await page.getByRole('link', { name: '‹ Terug' }).click();
	const banner = page.getByRole('link', { name: /Nakijken/ });
	await expect(banner).toBeVisible();
	await banner.click();
	await page.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await expect(page.getByText(new RegExp(`${recipe}.*na te kijken`))).toBeHidden();
});

test('deletes a recipe', async ({ page }) => {
	const recipe = unique('Weg');
	await createRecipe(page, recipe, ['1 citroen']);
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Recept verwijderen' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();
	await expect(page.getByRole('link', { name: new RegExp(recipe) })).toBeHidden();
});

test('products already on the list can be shared instead of added', async ({ page }) => {
	const veg = unique('Bloemkool');
	const Veg = veg[0].toUpperCase() + veg.slice(1);
	// one on the list already
	await page.goto('/');
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(`1 ${veg}`);
	await field.press('Enter');
	await page.goBack();

	const recipe = unique('Soep');
	await createRecipe(page, recipe, [`1 ${veg}`]);
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	await page.getByRole('button', { name: 'Op de lijst zetten' }).click();

	const row = page.getByRole('button', { name: new RegExp(Veg) });
	await expect(page.getByRole('heading', { name: 'Al op de lijst' })).toBeVisible();
	await expect(row).toContainText('×1 → wordt ×2');
	await row.click(); // share
	await expect(row).toContainText('Gedeeld');
	await page.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	const entry = page.getByRole('button', { name: `${Veg} bewerken` });
	await expect(entry).toContainText('×1');
	await expect(entry).toContainText(recipe);
});

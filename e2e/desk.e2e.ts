import { expect, test } from '@playwright/test';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;

// Large screen: three-column week, drag from the library, check in a side panel.
test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });
test.describe.configure({ mode: 'serial' });

/** the library renders once the page is hydrated and knows the screen is wide */
async function openWeek(page: import('@playwright/test').Page) {
	await page.goto('/week');
	await expect(page.getByRole('heading', { name: 'Recepten & producten' })).toBeVisible();
}

async function newRecipe(page: import('@playwright/test').Page, name: string, ingredient: string) {
	await page.goto('/recipes/new');
	await page.getByLabel('Naam').fill(name);
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	await adder.fill(`1 kg ${ingredient}`);
	await adder.press('Enter');
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten', exact: true })).toBeVisible();
}

test('the week shows library, week and list side by side, without the tab bar', async ({
	page
}) => {
	await openWeek(page);
	await expect(page.getByRole('heading', { name: 'Deze week' })).toBeVisible();
	await expect(page.getByRole('tab', { name: /Wekelijks/ })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Toevoegen', exact: true })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Producten opruimen' })).toBeVisible();
});

test('typing in the library and pressing Enter puts it on the list', async ({ page }) => {
	const name = unique('Bureauthee');
	await openWeek(page);
	await page.keyboard.press('/');
	const search = page.getByRole('searchbox', { name: 'Zoek in recepten en producten' });
	await expect(search).toBeFocused();
	await search.fill(name);
	await search.press('Enter');
	await expect(search).toHaveValue('');
	await expect(page.locator('#list-panel').getByText(name)).toBeVisible();
});

test('drag a recipe onto a day and a product onto the list', async ({ page }) => {
	const recipe = unique('Bureaustoof');
	const ingredient = unique('Bureauvlees');
	await newRecipe(page, recipe, ingredient);
	await openWeek(page);

	// by its date: a meal on the last day opens the next one, which is last then
	const date = await page.locator('li[data-day]').last().getAttribute('data-day');
	const day = page.locator(`li[data-day="${date}"]`);
	await page.locator('li.lib', { hasText: recipe }).dragTo(day);
	await expect(day).toContainText(recipe);

	// the ingredient is a product now; drag it from the search results onto the list
	const search = page.getByRole('searchbox', { name: 'Zoek in recepten en producten' });
	await search.fill(ingredient);
	await page.locator('li.lib', { hasText: ingredient }).dragTo(page.locator('#list-panel'));
	await expect(page.locator('#list-panel').getByText(ingredient)).toBeVisible();
});

test('checking opens in a side panel and closes when done', async ({ page }) => {
	const recipe = unique('Paneelsoep');
	const ingredient = unique('Paneelprei');
	await newRecipe(page, recipe, ingredient);
	await openWeek(page);
	await page.getByRole('button', { name: `${recipe} op de eerste vrije dag zetten` }).click();
	await expect(page.locator('li[data-day]').filter({ hasText: recipe })).toBeVisible();

	await page.keyboard.press('k');
	const panel = page.getByRole('dialog', { name: 'Ingrediënten nakijken' });
	await expect(panel).toBeVisible();
	await expect(page).toHaveURL(/\/week$/);
	await expect(panel.getByText(ingredient)).toBeVisible();
	await panel.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(panel).toBeHidden();
	await expect(page.locator('#list-panel').getByText(ingredient)).toBeVisible();
});

test('? lists the keyboard shortcuts', async ({ page }) => {
	await openWeek(page);
	await page.keyboard.press('?');
	const sheet = page.getByRole('dialog', { name: 'Sneltoetsen' });
	await expect(sheet).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await page.keyboard.press('l');
	await expect(page).toHaveURL(/\/$/);
});

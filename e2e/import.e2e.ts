import { expect, test } from '@playwright/test';

const RECIPE = `Easy chicken curry
Serves 4

Ingredients
- 2 onions, finely chopped
- 1 cup basmati rice
- 1 tsp salt
- 2 tbsp garam masala

Method
1. Fry the onions.
2. Cook the rice.`;

test('imports a pasted English recipe and learns the English names', async ({ page }) => {
	await page.goto('/recipes');
	await page.getByRole('link', { name: 'Recept plakken' }).click();
	await page.getByRole('textbox', { name: 'Recepttekst' }).fill(RECIPE);
	await page.getByRole('button', { name: 'Omzetten' }).click();

	await expect(page.getByRole('heading', { name: 'Nieuw recept' })).toBeVisible();
	await expect(page.getByLabel('Naam')).toHaveValue('Easy chicken curry');
	const line = (source: string) => page.getByRole('button', { name: `${source}: wijzigen` });
	await expect(line('2 onions, finely chopped')).toContainText('Uien');
	await expect(line('1 tsp salt')).toContainText('Zout');
	await expect(line('1 tsp salt')).toContainText('Bekend');
	await expect(line('2 tbsp garam masala')).toContainText('Nieuw');
	await expect(line('1 cup basmati rice')).toContainText('Welke bedoel je?');
	await expect(line('1 cup basmati rice')).toContainText('± 200 g');

	// must choose first
	await page.getByRole('button', { name: /Recept bewaren/ }).click();
	await expect(page.getByRole('alert')).toContainText('oranje');
	await page.getByRole('button', { name: 'Rijst', exact: true }).click();
	await expect(line('1 cup basmati rice')).toContainText('Rijst');

	const name = `Curry${Math.random().toString(36).slice(2, 6)}`;
	await page.getByLabel('Naam').fill(name);
	await page.getByRole('button', { name: 'Recept bewaren · 4 ingrediënten' }).click();

	// lands on the recipe, original text kept
	await expect(page.getByLabel('Naam')).toHaveValue(name);
	await expect(page.getByRole('textbox', { name: 'Hoeveelheid Rijst' })).toHaveValue('200 g');
	await page.getByText('Bereiding & originele tekst').click();
	await expect(page.getByText('- 1 cup basmati rice')).toBeVisible();

	// next time "onions" is known
	await page.goto('/recipes/import');
	await page
		.getByRole('textbox', { name: 'Recepttekst' })
		.fill('Soup\nIngredients\n3 onions\nMethod\nBoil.');
	await page.getByRole('button', { name: 'Omzetten' }).click();
	await expect(line('3 onions')).toContainText('Uien');
	await expect(line('3 onions')).toContainText('Bekend');
});

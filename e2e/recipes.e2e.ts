import { expect, test, type Page } from '@playwright/test';
import { ownFamily } from './own-family';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;

async function createRecipe(page: Page, name: string, lines: string[], method?: string) {
	await page.goto('/recipes');
	await page.getByRole('link', { name: 'Nieuw recept' }).click();
	await page.getByLabel('Naam').fill(name);
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	for (const line of lines) {
		await adder.fill(line);
		await adder.press('Enter');
	}
	if (method) {
		await page.getByText('Bereiding & originele tekst').click();
		await page.getByRole('textbox', { name: 'Bereiding', exact: true }).fill(method);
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

	// mark the herb optional; saving returns to the recipe
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	await page.getByRole('button', { name: 'Bewerken' }).click();
	await page
		.getByRole('switch', { name: `${herb[0].toUpperCase()}${herb.slice(1)} is optioneel` })
		.click();
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('button', { name: 'Bewerken' })).toBeVisible();
	await expect(page.getByRole('button', { name: /Korian/ })).toContainText('optioneel');

	// add the recipe from the add sheet
	await page.goto('/');
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const sheet = page.getByRole('dialog', { name: 'Toevoegen' });
	await sheet.getByRole('textbox').fill(recipe.toLowerCase());
	await expect(sheet.getByText('3 ingrediënten · daarna nakijken')).toBeVisible();
	await sheet.getByRole('textbox').press('Enter');
	// a day on the menu is optional
	await page
		.getByRole('dialog', { name: 'Op het menu zetten' })
		.getByRole('button', { name: 'Geen dag, enkel nakijken' })
		.click();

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

test('back from checking a recipe takes it off again', async ({ page }) => {
	const recipe = unique('Stoof');
	await createRecipe(page, recipe, [`2 ${unique('Wortel')}`]);
	await page.getByRole('link', { name: new RegExp(recipe) }).click();

	// the back link returns to the recipe
	await page.getByRole('button', { name: 'Op de lijst zetten' }).click();
	await expect(page.getByRole('heading', { name: 'Ingrediënten nakijken' })).toBeVisible();
	await page.getByRole('link', { name: '‹ Terug' }).click();
	await expect(page.getByRole('button', { name: 'Bewerken' })).toBeVisible();

	// and so does the browser's back
	await page.getByRole('button', { name: 'Op de lijst zetten' }).click();
	await expect(page.getByRole('heading', { name: 'Ingrediënten nakijken' })).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('button', { name: 'Bewerken' })).toBeVisible();

	// nothing waits to be checked
	await page.goto('/check');
	await expect(page.getByText(recipe)).toBeHidden();
	await page.goto('/');
	await expect(page.getByText(new RegExp(`${recipe}.*na te kijken`))).toBeHidden();
});

test('a recipe added from the add sheet can get a day on the menu', async ({ page }) => {
	const recipe = unique('Curry');
	await createRecipe(page, recipe, [`2 ${unique('Ui')}`]);

	await page.goto('/');
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(recipe.toLowerCase());
	await field.press('Enter');
	await page
		.getByRole('dialog', { name: 'Op het menu zetten' })
		.getByRole('button', { name: /vandaag/ })
		.click();

	// checked right away, and on the week for today
	await expect(page.getByRole('heading', { name: 'Ingrediënten nakijken' })).toBeVisible();
	await page.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await page.goto('/week');
	await expect(page.locator('li[data-day]').filter({ hasText: recipe })).toBeVisible();
});

test('a recipe put on the menu shows the banner until it is checked', async ({
	page: admin,
	browser
}) => {
	const page = await ownFamily(admin, browser);
	const recipe = unique('Soep');
	await createRecipe(page, recipe, [`3 ${unique('Prei')}`]);
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	await page.getByRole('button', { name: 'Op het menu zetten' }).click();
	const sheet = page.getByRole('dialog', { name: 'Op het menu zetten' });
	await sheet.getByRole('button', { name: /vandaag/ }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByText(new RegExp(`${recipe} op .* gezet`, 'i'))).toBeVisible();

	// not checked yet: the list reminds you
	await page.goto('/');
	const banner = page.getByRole('link', { name: /Nakijken/ });
	await expect(banner).toBeVisible();
	await banner.click();
	await page.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await expect(page.getByText(new RegExp(`${recipe}.*na te kijken`))).toBeHidden();
});

// a 2×2 red PNG
const PHOTO = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGM4Y6x0xliJAUIBACJSBIUHWkXOAAAAAElFTkSuQmCC',
	'base64'
);

test('adds, keeps and removes an optional photo of the result', async ({ page }) => {
	const recipe = unique('Taart');
	await createRecipe(page, recipe, ['200 g bloem']);
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	await expect(page.getByRole('button', { name: 'Bewerken' })).toBeVisible();

	// without a photo: no image and no placeholder, just the button at the end
	await expect(page.getByRole('img', { name: /zoals het gelukt is/ })).toHaveCount(0);
	await expect(
		page.getByRole('button', { name: 'Foto van het resultaat toevoegen' })
	).toBeVisible();

	await page
		.locator('input[type="file"]')
		.setInputFiles({ name: 'taart.png', mimeType: 'image/png', buffer: PHOTO });
	const photo = page.getByRole('img', { name: /zoals het gelukt is/ });
	await expect(photo).toBeVisible();
	await expect(page.getByRole('button', { name: 'Andere foto' })).toBeEnabled();
	await expect(photo).toHaveAttribute('src', /\/api\/recipes\/\d+\/photo\?v=/);

	// stored: still there after a reload, and loaded
	await page.reload();
	await expect(photo).toBeVisible();
	expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);

	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Foto verwijderen' }).click();
	await expect(photo).toHaveCount(0);
	await page.reload();
	await expect(
		page.getByRole('button', { name: 'Foto van het resultaat toevoegen' })
	).toBeVisible();
	await expect(photo).toHaveCount(0);
});

test('deletes a recipe', async ({ page }) => {
	const recipe = unique('Weg');
	await createRecipe(page, recipe, ['1 citroen']);
	await page.getByRole('link', { name: new RegExp(recipe) }).click();
	await page.getByRole('button', { name: 'Bewerken' }).click();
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

test('reads a recipe: servings, sub-recipes, steps and timers', async ({ page }) => {
	const sauce = unique('Saus');
	const milk = unique('Melkje');
	const cheese = unique('Kaasje');
	const dish = unique('Schotel');
	const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
	await createRecipe(page, sauce, [`500 ml ${milk}`], 'Laat de saus 5 min indikken.');
	await createRecipe(
		page,
		dish,
		[sauce, `200 g ${cheese}`],
		'1. Alles in een schaal.\n2. Bak 20 min.'
	);

	await page.getByRole('link', { name: new RegExp(dish) }).click();
	await expect(page.getByRole('heading', { name: cap(dish), level: 1 })).toBeVisible();
	// the sub-recipe is expanded in place
	const sauceToggle = page.getByRole('button', { name: `Ingrediënten van ${cap(sauce)}` });
	await expect(sauceToggle).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByRole('button', { name: new RegExp(cap(milk)) })).toContainText('500 ml');

	// six servings instead of four: everything scales, the recipe itself doesn't change
	await page.getByRole('button', { name: 'Meer', exact: true }).click();
	await page.getByRole('button', { name: 'Meer', exact: true }).click();
	await expect(page.getByRole('button', { name: new RegExp(cap(cheese)) })).toContainText('300 g');
	await expect(page.getByRole('button', { name: new RegExp(cap(milk)) })).toContainText('750 ml');
	await expect(sauceToggle).toContainText('×1,5');

	// gather an ingredient, collapse the sauce
	const cheeseRow = page.getByRole('button', { name: new RegExp(cap(cheese)) });
	await cheeseRow.click();
	await expect(cheeseRow).toHaveAttribute('aria-pressed', 'true');
	await sauceToggle.click();
	await expect(page.getByRole('button', { name: new RegExp(cap(milk)) })).toBeHidden();

	// steps: the sauce's method first, then the dish
	await expect(page.getByRole('heading', { name: cap(sauce), level: 3 })).toBeVisible();
	await page.getByRole('button', { name: `${cap(sauce)}: Stap 1 klaar` }).click();
	await expect(page.getByRole('button', { name: `${cap(sauce)}: Stap 1 klaar` })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.getByRole('button', { name: 'Timer van 20 min starten' }).click();
	const timers = page.getByRole('region', { name: 'Timers' });
	await expect(timers).toContainText(`${cap(dish)} · stap 2`);
	await expect(timers).toContainText(/19:5\d|20:00/);

	// progress survives a reload in this tab
	await page.reload();
	await expect(page.getByRole('button', { name: new RegExp(cap(cheese)) })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(page.getByRole('region', { name: 'Timers' })).toBeVisible();
	await page.getByRole('button', { name: `Timer ${cap(dish)} · stap 2 stoppen` }).click();
	await expect(page.getByRole('region', { name: 'Timers' })).toBeHidden();

	// cooking mode, and back to reading
	await page.getByRole('button', { name: 'Koken' }).click();
	await expect(page.getByRole('button', { name: 'Klaar met koken' })).toBeVisible();
	await page.getByRole('button', { name: 'Klaar met koken' }).click();
	await expect(page.getByRole('button', { name: 'Bewerken' })).toBeVisible();
	await page.getByRole('button', { name: 'Opnieuw beginnen' }).click();
	await expect(cheeseRow).toHaveAttribute('aria-pressed', 'false');
});

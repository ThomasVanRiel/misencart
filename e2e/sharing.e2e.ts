import { expect, test } from '@playwright/test';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

test('a recipe with a sub-recipe, shared and filterable on the public page', async ({
	page,
	browser
}) => {
	const sauce = unique('Saus');
	const meat = unique('Gehakt');
	const dish = unique('Lasagne');

	// the sub-recipe
	await page.goto('/recipes/new');
	await page.getByLabel('Naam').fill(sauce);
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	await adder.fill(`500 g ${meat}`);
	await adder.press('Enter');
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();

	// the dish: the sauce as a sub-recipe, with a time, shared
	await page.goto('/recipes/new');
	await page.getByLabel('Naam').fill(dish);
	await page.getByLabel('Bereidingstijd in minuten (optioneel)').fill('25');
	await adder.fill(sauce.toLowerCase());
	await page.getByRole('button', { name: new RegExp(`${cap(sauce)}.*recept`, 'i') }).click();
	await expect(page.getByLabel(`Hoeveel keer ${cap(sauce)}`)).toHaveValue('×1');
	await adder.fill('250 g lasagnevellen');
	await adder.press('Enter');
	await page.getByRole('switch', { name: 'Delen met iedereen' }).click();
	await page.getByLabel('Naam bij het recept (optioneel)').fill('E2E-kok');
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();

	// anyone can read it, without signing in
	const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
	const visitor = await anon.newPage();
	await visitor.goto(`/public?ingredient=${meat}`);
	await expect(visitor.getByRole('link', { name: new RegExp(cap(dish)) })).toContainText(
		'25 min · door E2E-kok'
	);
	// a link with filters on opens with the filters shown
	await expect(visitor.getByLabel('Met ingrediënt')).toHaveValue(meat);
	await visitor.goto(`/public?ingredient=${meat}&max=15`);
	await expect(visitor.getByRole('link', { name: new RegExp(cap(dish)) })).toHaveCount(0);
	await visitor.goto(`/public?ingredient=${meat}`);
	await visitor.getByRole('link', { name: new RegExp(cap(dish)) }).click();
	await expect(visitor.getByRole('heading', { name: cap(dish) })).toBeVisible();
	await expect(visitor.getByRole('link', { name: cap(sauce) })).toBeVisible();
	await expect(visitor.getByText('Meld je aan om dit recept')).toBeVisible();
	const publicPath = new URL(visitor.url()).pathname;
	// the URL is the name in kebab case, and the page offers the link for the installed app
	expect(publicPath).toBe(`/gedeeld/${dish.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
	await expect(visitor.getByRole('button', { name: 'Link delen' })).toBeVisible();
	await anon.close();

	// from the public page too, going back from checking leaves nothing planned
	await page.goto(publicPath);
	await page.getByRole('button', { name: 'Op de lijst zetten' }).click();
	await expect(page.getByRole('heading', { name: 'Ingrediënten nakijken' })).toBeVisible();
	await page.getByRole('link', { name: '‹ Terug' }).click();
	await expect(page.getByRole('heading', { name: cap(dish) })).toBeVisible();
	await page.goto('/check');
	await expect(page.getByRole('button', { name: new RegExp(cap(meat)) })).toBeHidden();

	// planned, the check screen shows the sub-recipe's products
	await page.goto('/recipes');
	// the filters stay folded away until asked for
	await expect(page.getByLabel('Met ingrediënt')).toBeHidden();
	await page.getByRole('button', { name: 'Filters' }).click();
	await page.getByLabel('Met ingrediënt').fill(meat);
	await expect(page.getByRole('button', { name: 'Filters · 1' })).toBeVisible();
	await page.getByRole('link', { name: new RegExp(cap(dish)) }).click();
	await page.getByRole('button', { name: 'Op de lijst zetten' }).click();
	await expect(page.getByRole('heading', { name: 'Ingrediënten nakijken' })).toBeVisible();
	await expect(page.getByRole('button', { name: new RegExp(cap(meat)) })).toBeVisible();
	await expect(page.getByRole('button', { name: /Lasagnevellen/ })).toBeVisible();
	// finish the check so no meal stays pending for other tests
	await page.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
});

test('share and stop sharing from the recipe screen, without the editor', async ({ page }) => {
	const dish = unique('Stoofvlees');
	await page.goto('/recipes/new');
	await page.getByLabel('Naam').fill(dish);
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await page.getByRole('link', { name: new RegExp(cap(dish)) }).click();
	await expect(page.getByRole('heading', { name: cap(dish) })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Link delen' })).toBeHidden();

	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Delen met iedereen' }).click();
	await expect(page.getByRole('button', { name: 'Link delen' })).toBeVisible();
	await expect(page.getByText('Gedeeld met iedereen').first()).toBeVisible();
	expect((await page.request.get(`/public/${dish.toLowerCase()}`)).ok()).toBe(true);

	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Niet meer delen' }).click();
	await expect(page.getByRole('button', { name: 'Delen met iedereen' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Link delen' })).toBeHidden();
	// after a reload too
	await page.reload();
	await expect(page.getByRole('button', { name: 'Delen met iedereen' })).toBeVisible();
});

test('stop sharing from the shared page; going back to a recipe no longer shared', async ({
	page
}) => {
	const share = async (dish: string) => {
		await page.goto('/recipes/new');
		await page.getByLabel('Naam').fill(dish);
		await page.getByRole('button', { name: 'Bewaren' }).click();
		await page.getByRole('link', { name: new RegExp(cap(dish)) }).click();
		page.once('dialog', (d) => void d.accept());
		await page.getByRole('button', { name: 'Delen met iedereen' }).click();
		await expect(page.getByRole('button', { name: 'Link delen' })).toBeVisible();
	};

	// from the shared page itself: back to the list, which the back button doesn't leave
	const first = unique('Bechamel');
	await share(first);
	await page.goto('/public');
	await page.goto(`/public/${first.toLowerCase()}`);
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Niet meer delen' }).click();
	await expect(page.getByRole('heading', { name: 'Gedeelde recepten' })).toBeVisible();
	await expect(page.getByText('Niet meer gedeeld')).toBeVisible();
	await expect(page.getByRole('link', { name: new RegExp(cap(first)) })).toHaveCount(0);

	// stopped from the recipe screen, going back to the shared page lands on the list
	const second = unique('Bechamel');
	await share(second);
	await page.goto(`/public/${second.toLowerCase()}`);
	await page.getByRole('button', { name: 'Openen bij mijn recepten' }).click();
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Niet meer delen' }).click();
	await expect(page.getByRole('button', { name: 'Delen met iedereen' })).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('heading', { name: 'Gedeelde recepten' })).toBeVisible();
	await expect(page.getByText('Recept niet gevonden')).toBeVisible();
	expect(new URL(page.url()).search).toBe('');
});

import { expect, test, type Page } from '@playwright/test';
import { ownFamily } from './own-family';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;
const days = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const todayName = days[new Date().getDay()];
/** a day later this week, or today on Sunday */
const laterName = new Date().getDay() === 0 ? 'zondag' : days[Math.min(new Date().getDay() + 1, 6)];

// Week tests share one week menu: run them one after another.
test.describe.configure({ mode: 'serial' });

async function addMeal(page: Page, day: string, text: string, pick?: string) {
	await page
		.getByRole('button', { name: `Maaltijd toevoegen op ${day}` })
		.first()
		.click();
	const sheet = page.getByRole('dialog', { name: 'Maaltijd toevoegen' });
	await sheet.getByRole('textbox').fill(text);
	if (pick) await sheet.getByRole('button', { name: new RegExp(pick) }).click();
	else await sheet.getByRole('textbox').press('Enter');
	await expect(sheet).toBeHidden();
}

test('plans a free-text meal today and marks it made', async ({ page }) => {
	const title = unique('Pizzavond');
	await page.goto('/week');
	await expect(page.getByRole('heading', { name: 'Deze week' })).toBeVisible();
	await addMeal(page, todayName, title);
	await expect(page.getByText(/zonder recept/)).toBeVisible();

	const open = page.getByRole('button', { name: `${title}: details` });
	await expect(open).toBeVisible();
	await expect(open).toContainText('Vandaag');
	await page.getByRole('button', { name: `${title}: gemaakt` }).click();
	await expect(open).toContainText('Gemaakt');
	await expect(page.getByRole('button', { name: `${title}: gemaakt` })).toBeHidden();
});

test('a planned recipe shows the dot, the banner and the shopping reminder', async ({
	page: admin,
	browser
}) => {
	// its own family: other tests confirming Nakijken would check this meal too
	const page = await ownFamily(admin, browser);
	const recipe = unique('Stoof');
	const ingredient = unique('Stoofvlees');
	await page.goto('/recipes/new');
	await page.getByLabel('Naam').fill(recipe);
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	await adder.fill(`1 kg ${ingredient}`);
	await adder.press('Enter');
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();

	await page.getByRole('link', { name: 'Week' }).click();
	await addMeal(page, laterName, recipe.slice(0, 6), recipe);
	await expect(page.getByRole('button', { name: 'Nakijken', exact: true })).toBeVisible();
	await expect(page.locator('li[data-day]').filter({ hasText: recipe })).toContainText('nakijken');
	await expect(page.getByRole('img', { name: 'Maaltijden om na te kijken' })).toBeVisible();
	await expect(page.getByRole('link', { name: /nakijken/ })).toBeVisible();

	// reminder before going to the shop
	await page.getByRole('link', { name: /^Lijst/ }).click();
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	// something on the list, so there is a "Start met winkelen" button
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(unique('Melkje'));
	await field.press('Enter');
	await page.goBack();
	const start = page.getByRole('button', { name: /Start met winkelen|Verder winkelen/ });
	if ((await start.textContent())?.includes('Start')) {
		await start.click();
		await expect(page.getByRole('alert')).toContainText('na te kijken');
		await page.getByRole('alert').getByRole('link', { name: 'Nakijken' }).click();
	} else {
		await page.goto('/check');
	}
	await page.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
	await page.getByRole('link', { name: 'Week' }).click();
	await expect(page.locator('li[data-day]').filter({ hasText: recipe })).toContainText('1 ingr.');

	// optional date for an ingredient, from the meal sheet
	await page.getByRole('button', { name: `${recipe}: details` }).click();
	const sheet = page.getByRole('dialog', { name: recipe });
	const Ingredient = ingredient[0].toUpperCase() + ingredient.slice(1);
	await sheet.getByRole('button', { name: `Houdbaar tot, ${Ingredient}` }).click();
	const wheel = sheet.getByRole('listbox', { name: `Houdbaar tot, ${Ingredient}` });
	await wheel.focus();
	// placeholder → today → tomorrow → the day after: on or after the meal's day, so not late
	for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
	await page.waitForTimeout(600);
	await expect(sheet.getByRole('button', { name: `Houdbaar tot, ${Ingredient}` })).toHaveText(
		/\w\w \d+\/\d+/
	);
	await sheet.getByRole('button', { name: 'Sluiten' }).click();
	await expect(page.locator('li[data-day]').filter({ hasText: recipe })).toContainText(
		`${ingredient.toLowerCase()} tot`
	);

	// cook it: the recipe opens in cooking mode, back returns to the week
	await page.getByRole('button', { name: `${recipe}: details` }).click();
	await page.getByRole('dialog', { name: recipe }).getByRole('link', { name: 'Koken' }).click();
	await expect(page.getByRole('heading', { name: recipe, level: 1 })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Klaar met koken' })).toBeVisible();
	await page.getByRole('link', { name: '‹ Terug' }).click();
	await expect(page.locator('li[data-day]').filter({ hasText: recipe })).toBeVisible();
});

test("puts a meal's ingredient on the list from its sheet", async ({ page: admin, browser }) => {
	// its own family: the meal waits for Nakijken, which other tests confirm
	const page = await ownFamily(admin, browser);
	const recipe = unique('Wok');
	const ingredient = unique('Wokgroente');
	const Ingredient = ingredient[0].toUpperCase() + ingredient.slice(1);
	await page.goto('/recipes/new');
	await page.getByLabel('Naam').fill(recipe);
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	await adder.fill(`400 g ${ingredient}`);
	await adder.press('Enter');
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();

	await page.getByRole('link', { name: 'Week' }).click();
	await addMeal(page, laterName, recipe.slice(0, 4), recipe);
	await page.getByRole('button', { name: `${recipe}: details` }).click();
	const sheet = page.getByRole('dialog', { name: recipe });
	await sheet.getByRole('button', { name: `${Ingredient} op de lijst zetten` }).click();
	await expect(sheet.getByText('Op de lijst', { exact: true })).toBeVisible();
	await sheet.getByRole('button', { name: 'Sluiten' }).click();

	await page.getByRole('link', { name: /^Lijst/ }).click();
	await page.getByRole('tab', { name: /Wekelijks/ }).click();
	// the row itself: the name also shows in the "added" toast and the Add sheet's library
	await expect(page.getByRole('button', { name: `${Ingredient} bewerken` })).toBeVisible();
});

test('moves a meal to another day via its sheet', async ({ page }) => {
	const title = unique('Soepje');
	await page.goto('/week');
	await addMeal(page, todayName, title);
	await page.getByRole('button', { name: `${title}: details` }).click();
	const sheet = page.getByRole('dialog', { name: title });
	await sheet.getByRole('button', { name: laterName, exact: true }).click();
	await expect(page.getByText(new RegExp(`${title} naar ${laterName}`))).toBeVisible();
	await expect(page.locator(`li[data-day]`).filter({ hasText: title })).toHaveCount(1);
});

test('drags a meal to another day', async ({ page }) => {
	const title = unique('Sleep');
	await page.goto('/week');
	// plan it on Sunday (the last row) and drag it up to Monday
	await addMeal(page, 'zondag', title);
	const handle = page.getByRole('button', { name: `${title} verslepen` });
	const monday = page.locator('li[data-day]').first();
	const from = (await handle.boundingBox())!;
	const to = (await monday.boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2, { steps: 12 });
	await page.mouse.up();
	await expect(page.getByText(new RegExp(`${title} naar maandag`))).toBeVisible();
	await expect(monday).toContainText(title);
});

test("drags today's meal to a later day, next to ✓ and ✕", async ({ page }) => {
	const title = unique('Vandaag');
	await page.goto('/week');
	await addMeal(page, todayName, title);
	await expect(
		page.getByRole('button', { name: new RegExp(`${title}.*gemaakt`) }).first()
	).toBeVisible();
	const handle = page.getByRole('button', { name: `${title} verslepen` });
	// the last row is always after today (the week runs on when its last day is planned)
	const last = page.locator('li[data-day]').last();
	await last.scrollIntoViewIfNeeded();
	const from = (await handle.boundingBox())!;
	const to = (await last.boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2, { steps: 12 });
	await page.mouse.up();
	await expect(last).toContainText(title);
});

test('lists perishables by date, also products outside any recipe', async ({ page }) => {
	const name = unique('Tiramisu');
	await page.goto('/week');
	await page.getByRole('button', { name: '+ Product met datum' }).click();
	const sheet = page.getByRole('dialog', { name: 'Houdbaar tot' });
	await sheet.getByRole('textbox').fill(name);
	await sheet.getByRole('button', { name: `+ ${name}` }).click();
	const wheel = sheet.getByRole('listbox');
	// starts on a placeholder; one step down is today
	await expect(wheel.getByRole('option', { selected: true })).toHaveText(
		'Scrol of tik om te kiezen'
	);
	await wheel.focus();
	await page.keyboard.press('ArrowDown');
	await expect(wheel.getByRole('option', { selected: true })).toHaveText(/^vandaag /);
	await page.waitForTimeout(600);
	await sheet.getByRole('button', { name: 'Bewaren' }).click();

	const row = page.getByRole('button', {
		name: `${name[0].toUpperCase()}${name.slice(1)}: datum wijzigen`
	});
	await expect(row).toContainText('te gebruiken tot');
	await row.click();
	await page.getByRole('button', { name: 'Opgebruikt · datum weg' }).click();
	await expect(row).toBeHidden();
});

async function newRecipe(page: Page, name: string, lines: string[]) {
	await page.goto('/recipes/new');
	await page.getByLabel('Naam', { exact: true }).fill(name);
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	for (const line of lines) {
		await adder.fill(line);
		await adder.press('Enter');
	}
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByRole('heading', { name: 'Recepten' })).toBeVisible();
}

const row = (page: Page, text: string) => page.locator('li[data-day]').filter({ hasText: text });

test('gives a free-text meal one of the recipes', async ({ page }) => {
	const recipe = unique('Lasagne');
	await newRecipe(page, recipe, [`1 pak ${unique('Vellen')}`]);
	const title = unique('Italiaans');
	await page.goto('/week');
	await addMeal(page, laterName, title);

	await page.getByRole('button', { name: `${title}: details` }).click();
	await page
		.getByRole('dialog', { name: title })
		.getByRole('button', { name: 'Recept kiezen' })
		.click();
	const picker = page.getByRole('dialog', { name: 'Recept kiezen' });
	await expect(picker.getByRole('textbox')).toHaveValue(title);
	await picker.getByRole('textbox').fill(recipe);
	await picker.getByRole('button', { name: new RegExp(recipe) }).click();

	await expect(row(page, recipe)).toContainText('nakijken');
	await expect(row(page, title)).toHaveCount(0);
});

test('turns a free-text meal into a new recipe', async ({ page }) => {
	const title = unique('Ovenschotel');
	await page.goto('/week');
	await addMeal(page, laterName, title);
	await page.getByRole('button', { name: `${title}: details` }).click();
	await page
		.getByRole('dialog', { name: title })
		.getByRole('link', { name: 'Maak er een recept van' })
		.click();

	await expect(page.getByLabel('Naam', { exact: true })).toHaveValue(title);
	await expect(page.getByText(`Voor ${title}`)).toBeVisible();
	const adder = page.getByRole('textbox', { name: 'Ingrediënt toevoegen' });
	await adder.fill(`500 g ${unique('Witloofje')}`);
	await adder.press('Enter');
	await page.getByRole('button', { name: 'Bewaren' }).click();

	await expect(page.getByRole('heading', { name: 'Deze week' })).toBeVisible();
	await expect(row(page, title)).toContainText('nakijken');
});

test('dates a product for a free-text meal', async ({ page }) => {
	const title = unique('Restjes');
	const product = unique('Mozza');
	await page.goto('/week');
	await addMeal(page, laterName, title);
	await page.getByRole('button', { name: `${title}: details` }).click();
	await page
		.getByRole('dialog', { name: title })
		.getByRole('button', { name: '+ Product met datum' })
		.click();

	const sheet = page.getByRole('dialog', { name: 'Houdbaar tot' });
	await expect(sheet).toContainText(`voor ${title}`);
	await sheet.getByRole('textbox').fill(product);
	await sheet.getByRole('button', { name: `+ ${product}` }).click();
	const wheel = sheet.getByRole('listbox');
	await wheel.focus();
	// placeholder → today → tomorrow → the day after: not before the meal's day
	for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
	await page.waitForTimeout(600);
	await sheet.getByRole('button', { name: 'Bewaren' }).click();

	// back in the meal sheet, the product is listed with its date
	const Product = product[0].toUpperCase() + product.slice(1);
	const mealSheet = page.getByRole('dialog', { name: title });
	await expect(mealSheet.getByRole('button', { name: `Houdbaar tot, ${Product}` })).toHaveText(
		/\w\w \d+\/\d+/
	);
	await mealSheet.getByRole('button', { name: 'Sluiten' }).click();
	await expect(row(page, title)).toContainText(new RegExp(product, 'i'));
});

test('checks or unchecks a whole group at once', async ({ page }) => {
	const recipe = unique('Croques');
	const fresh = unique('Toastkaas');
	await newRecipe(page, recipe, [`8 ${fresh}`, 'Zout']);
	await page.goto('/week');
	await addMeal(page, laterName, recipe.slice(0, 6), recipe);
	await page.goto('/check');

	const Fresh = fresh[0].toUpperCase() + fresh.slice(1);
	const freshRow = page.getByRole('button', { name: new RegExp(`^${Fresh}`) });
	const saltRow = page.getByRole('button', { name: /^Zout/ });
	await expect(freshRow).toHaveAttribute('aria-pressed', 'true');
	await expect(saltRow).toHaveAttribute('aria-pressed', 'false');

	await page.getByRole('button', { name: 'Te kopen: alles uitvinken' }).click();
	await expect(freshRow).toHaveAttribute('aria-pressed', 'false');
	await page.getByRole('button', { name: 'Te kopen: alles aanvinken' }).click();
	await expect(freshRow).toHaveAttribute('aria-pressed', 'true');

	await page.getByRole('button', { name: 'Wellicht in huis: alles aanvinken' }).click();
	await expect(saltRow).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Wellicht in huis: alles uitvinken' }).click();
	await expect(saltRow).toHaveAttribute('aria-pressed', 'false');

	// done: nothing left pending for other tests
	await page.getByRole('button', { name: /op de lijst zetten/ }).click();
	await expect(page.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();
});

test('puts a note on a day, changes it and removes it', async ({ page: admin, browser }) => {
	const page = await ownFamily(admin, browser);
	await page.goto('/week');
	await page
		.getByRole('button', { name: `Maaltijd toevoegen op ${todayName}` })
		.first()
		.click();
	const add = page.getByRole('dialog', { name: 'Maaltijd toevoegen' });
	// what was typed as a meal goes along
	await add.getByRole('textbox').fill('Oma komt');
	await add.getByRole('button', { name: 'Notitie bij deze dag' }).click();
	const sheet = page.getByRole('dialog', { name: 'Notitie', exact: true });
	await expect(sheet.getByRole('textbox')).toHaveValue('Oma komt');
	await sheet.getByRole('textbox').fill('Oma komt langs');
	await sheet.getByRole('textbox').press('Enter');
	await expect(sheet).toBeHidden();
	await expect(add).toBeHidden();

	const note = (text: string) =>
		page.getByRole('button', { name: `Notitie op ${todayName}: ${text}` });
	await expect(note('Oma komt langs')).toBeVisible();
	// still there from the server, and the day is still free
	await page.reload();
	await expect(page.getByText('+ Maaltijd toevoegen')).toHaveCount(7);

	await note('Oma komt langs').click();
	await sheet.getByRole('textbox').fill('Kerstfeestje');
	await sheet.getByRole('button', { name: 'Bewaren' }).click();
	await note('Kerstfeestje').click();
	await sheet.getByRole('button', { name: 'Notitie verwijderen' }).click();
	await expect(sheet).toBeHidden();
	await expect(note('Kerstfeestje')).toBeHidden();
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Deze week' })).toBeVisible();
	await expect(note('Kerstfeestje')).toBeHidden();
	await page.context().close();
});

test('writes the family note in one box: styled as typed, saved by itself', async ({
	page: admin,
	browser
}) => {
	const page = await ownFamily(admin, browser);
	await page.goto('/week');
	const box = page.getByRole('textbox', { name: 'Notitie voor het gezin' });
	await box.click();
	await expect(page.getByRole('toolbar', { name: 'Opmaak' })).toBeVisible();
	await page.keyboard.type('# Feest');
	await page.keyboard.press('Enter');
	await page.keyboard.type('- [ ] **dessert**');
	// Enter carries the to-do list on
	await page.keyboard.press('Enter');
	await page.keyboard.type('voorgerecht');
	await expect(box.locator('.line.h')).toHaveText('# Feest');
	await expect(box.locator('.b')).toHaveText('dessert');
	await expect(box.locator('.line').nth(2)).toHaveText('- [ ] voorgerecht');

	// leaving the box saves it
	await page.getByRole('heading', { name: 'Notities' }).click();
	await expect(page.getByRole('toolbar', { name: 'Opmaak' })).toBeHidden();
	await expect(page.locator('.family-note small')).toHaveText(/vandaag/);
	await page.reload();
	await expect(box.locator('.line')).toHaveText([
		'# Feest',
		'- [ ] **dessert**',
		'- [ ] voorgerecht'
	]);

	// a tap ticks a to-do, without typing
	await box.locator('.line').nth(1).locator('.task').click();
	await expect(box.locator('.line').nth(1)).toHaveAttribute('data-done', 'true');
	await page.reload();
	await expect(box.locator('.line').nth(1)).toHaveText('- [x] **dessert**');
	await page.context().close();
});

import { expect, test } from '@playwright/test';
import { ADMIN_PASSWORD, FAMILY, PIN } from './global-setup';

const unique = (base: string) => `${base}${Math.random().toString(36).slice(2, 7)}`;

// These tests share families (the friend's family from the first test): run them in order.
test.describe.configure({ mode: 'serial' });

test('the admin invites a friend; their family is separate', async ({ page, browser }) => {
	// admin (signed in to /admin in the global setup): create an invite link
	await page.goto('/admin');
	await expect(page.getByRole('heading', { name: 'Gezinnen' })).toBeVisible();
	await page.getByRole('button', { name: 'Uitnodiging maken' }).click();
	const link = await page.getByRole('textbox', { name: 'Uitnodiging maken' }).inputValue();
	expect(link).toMatch(/\/setup\?invite=[\w-]+$/);

	// something only the admin's family has
	const ours = unique('Ons');
	await page.goto('/');
	await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await field.fill(ours);
	await field.press('Enter');
	await page.goBack();

	// friend: open the link on their own phone
	const friendCtx = await browser.newContext({
		viewport: { width: 390, height: 844 },
		storageState: { cookies: [], origins: [] }
	});
	const friend = await friendCtx.newPage();
	await friend.goto(link);
	// first what this is, then the form; reading doesn't use up the invitation
	await expect(
		friend.getByRole('heading', { name: 'Boodschappen, samen geregeld.' })
	).toBeVisible();
	await expect(friend.getByRole('heading', { name: 'Zet de app op je beginscherm' })).toBeVisible();
	await friend.reload();
	await friend.getByRole('link', { name: 'Maak je gezin aan' }).click();
	await expect(friend.getByRole('heading', { name: 'Welkom!' })).toBeInViewport();
	// honest about what the server owner can see
	await expect(friend.getByText('Eerlijk is eerlijk')).toBeVisible();
	await expect(
		friend.getByText(/kan jullie lijst, recepten en klantenkaarten in principe inkijken/)
	).toBeVisible();
	await expect(friend.getByRole('link', { name: /kijk gerust mee op GitHub/ })).toHaveAttribute(
		'href',
		'https://github.com/ThomasVanRiel/misencart'
	);
	const family = unique('Familie Vriend');
	await friend.getByLabel('Naam van je gezin').fill(FAMILY); // taken
	await friend.getByLabel('Gezinscode (minstens 8 tekens)').fill('vriend-1234');
	await friend.getByLabel('Herhaal de gezinscode').fill('vriend-1234');
	await friend.getByLabel('Jouw naam').fill('Vriend');
	await friend.getByRole('button', { name: 'Starten' }).click();
	await expect(friend.getByRole('alert')).toContainText('al in gebruik');
	await friend.getByLabel('Naam van je gezin').fill(family);
	await friend.getByLabel('Gezinscode (minstens 8 tekens)').fill('vriend-1234');
	await friend.getByLabel('Herhaal de gezinscode').fill('vriend-1234');
	await friend.getByRole('button', { name: 'Starten' }).click();
	await expect(friend.getByRole('heading', { name: 'Boodschappenlijst' })).toBeVisible();

	// separate data
	await expect(friend.getByRole('button', { name: `${ours} bewerken` })).toBeHidden();
	const theirs = unique('Hunne');
	await friend.getByRole('button', { name: 'Toevoegen', exact: true }).click();
	const friendField = friend.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
	await friendField.fill(theirs);
	await friendField.press('Enter');
	await friend.goBack();
	await expect(friend.getByRole('button', { name: `${theirs} bewerken` })).toBeVisible();
	await page.reload();
	await expect(page.getByRole('button', { name: `${ours} bewerken` })).toBeVisible();
	await expect(page.getByRole('button', { name: `${theirs} bewerken` })).toBeHidden();

	// the friend can't get into /admin (it has its own password), and the link is used up
	await friend.goto('/admin');
	await expect(friend).toHaveURL(/\/admin\/login$/);
	await friend.goto(link);
	await expect(friend.getByRole('alert')).toContainText('verlopen of al gebruikt');

	// the admin sees the new family
	await page.goto('/admin');
	await expect(page.getByText(family)).toBeVisible();

	// another phone of the friend's family signs in with name + code
	const second = await browser.newContext({
		viewport: { width: 390, height: 844 },
		storageState: { cookies: [], origins: [] }
	});
	const phone = await second.newPage();
	await phone.goto('/login');
	await phone.getByLabel('Naam van je gezin').fill(family.toUpperCase());
	await phone.getByLabel('Gezinscode').fill('vriend-1234');
	await phone.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(phone.getByRole('heading', { name: 'Wie ben je?' })).toBeVisible();
	await expect(phone.getByText(`Gezin: ${family}`)).toBeVisible();

	// right code, wrong family: no way in
	await phone.goto('/login');
	await phone.context().clearCookies();
	await phone.goto('/login');
	await phone.getByLabel('Naam van je gezin').fill(FAMILY);
	await phone.getByLabel('Gezinscode').fill('vriend-1234');
	await phone.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(phone.getByRole('alert')).toHaveText('Gezinsnaam of code klopt niet.');
	expect(PIN).not.toBe('vriend-1234');

	// the friend forgot their code: the admin sets a new one, their phones are signed out
	await phone.goto('/login');
	await phone.getByLabel('Naam van je gezin').fill(family);
	await phone.getByLabel('Gezinscode').fill('vriend-1234');
	await phone.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(phone.getByRole('heading', { name: 'Wie ben je?' })).toBeVisible();
	await page.goto('/admin');
	await page
		.getByRole('listitem')
		.filter({ hasText: family })
		.getByRole('button', { name: 'Naam wijzigen' })
		.click();
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Nieuwe gezinscode' }).click();
	const newCode = await page
		.getByRole('textbox', { name: `Nieuwe gezinscode voor ${family}` })
		.inputValue();
	expect(newCode).toMatch(/^[a-z2-9]{10}$/);
	await phone.goto('/');
	await expect(phone).toHaveURL(/\/login$/);
	await phone.getByLabel('Naam van je gezin').fill(family);
	await phone.getByLabel('Gezinscode').fill(newCode);
	await phone.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(phone.getByRole('heading', { name: 'Wie ben je?' })).toBeVisible();

	await friendCtx.close();
	await second.close();
});

test('the admin can rename a family', async ({ page }) => {
	// rename the friend's family from the first test (not the shared test family)
	await page.goto('/admin');
	const row = page
		.getByRole('listitem')
		.filter({ hasText: /Familie Vriend/ })
		.first();
	await row.getByRole('button', { name: 'Naam wijzigen' }).click();
	const name = unique('Familie Hernoemd');
	await page.getByRole('textbox', { name: /Nieuwe naam voor/ }).fill(name);
	await page.getByRole('button', { name: 'Bewaren' }).click();
	await expect(page.getByText(name)).toBeVisible();
});

test('/admin needs the admin password, not a family session', async ({ browser }) => {
	// a family member's phone: family session only
	const ctx = await browser.newContext({
		viewport: { width: 390, height: 844 },
		storageState: { cookies: [], origins: [] }
	});
	const page = await ctx.newPage();
	await page.goto('/login');
	await page.getByLabel('Naam van je gezin').fill(FAMILY);
	await page.getByLabel('Gezinscode').fill(PIN);
	await page.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(page.getByRole('heading', { name: 'Wie ben je?' })).toBeVisible();

	await page.goto('/admin');
	await expect(page).toHaveURL(/\/admin\/login$/);
	await page.getByLabel('Beheerwachtwoord').fill('fout-wachtwoord');
	await page.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(page.getByRole('alert')).toHaveText('Dat wachtwoord klopt niet.');
	await page.getByLabel('Beheerwachtwoord').fill(ADMIN_PASSWORD);
	await page.getByRole('button', { name: 'Aanmelden' }).click();
	await expect(page.getByRole('heading', { name: 'Gezinnen' })).toBeVisible();
	await page.getByRole('button', { name: 'Afmelden' }).click();
	await expect(page).toHaveURL(/\/admin\/login$/);
	await ctx.close();
});

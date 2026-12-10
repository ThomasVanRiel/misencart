// Screenshots for the README and docs, from a fresh build with demo data (scripts/demo/seed.ts).
// Usage: npm run screenshots   (builds first; first time: npx playwright install chromium)
import { spawn, spawnSync } from 'node:child_process';
import { chromium, type Page } from '@playwright/test';
import { DEMO, DEMO_DIR } from './demo';

const PORT = 4174;
const BASE = `http://localhost:${PORT}`;
const OUT = 'docs/screenshots';
/** Screenshots the welcome page (/welcome, invitation links) shows; served from static/. */
const WELCOME = new Set(['list', 'week', 'check', 'shop', 'recipe-cook']);
const env = { ...process.env, DATA_DIR: DEMO_DIR, TZ: 'Europe/Brussels' };

const seeded = spawnSync('npx', ['tsx', 'scripts/demo/seed.ts'], { env, stdio: 'inherit' });
if (seeded.status !== 0) process.exit(seeded.status ?? 1);

const server = spawn('node', ['build'], {
	env: { ...env, PORT: String(PORT), ORIGIN: BASE },
	stdio: ['ignore', 'inherit', 'inherit']
});
const stop = () => server.kill();
process.on('exit', stop);

for (let i = 0; ; i++) {
	const ok = await fetch(`${BASE}/health`).then(
		(r) => r.ok,
		() => false
	);
	if (ok) break;
	if (i > 100) throw new Error('server did not start');
	await new Promise((r) => setTimeout(r, 100));
}

const browser = await chromium.launch(
	process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
);
const context = await browser.newContext({
	baseURL: BASE,
	viewport: { width: 390, height: 844 },
	deviceScaleFactor: 2,
	isMobile: true,
	hasTouch: true,
	locale: 'nl-BE',
	timezoneId: 'Europe/Brussels',
	colorScheme: 'light',
	reducedMotion: 'reduce'
});
const page = await context.newPage();

async function shot(name: string, target: Page = page) {
	await target.waitForLoadState('networkidle');
	await target.waitForTimeout(300);
	await target.screenshot({ path: `${OUT}/${name}.png` });
	console.log(`${OUT}/${name}.png`);
	if (WELCOME.has(name)) {
		await target.screenshot({ path: `static/welcome/${name}.jpg`, type: 'jpeg', quality: 80 });
	}
}

// What an invited family sees first (also /welcome)
await page.goto('/welcome');
await shot('welcome');

// sign in as Lies
await page.goto('/login');
await page.getByLabel('Naam van je gezin').fill(DEMO.family);
await page.getByLabel('Gezinscode').fill(DEMO.code);
await page.getByRole('button', { name: 'Aanmelden' }).click();
await page.getByRole('button', { name: DEMO.member, exact: true }).click();
await page.getByRole('heading', { name: 'Boodschappenlijst' }).waitFor();

// Lijst
await shot('list');
// tap a product: amount and category
await page.getByRole('button', { name: 'Karnemelk bewerken' }).click();
await page.getByRole('radiogroup', { name: 'Categorie' }).waitFor();
await shot('entry');
await page.goBack();

// Snel toevoegen: shortcuts and typos
await page.getByRole('button', { name: 'Toevoegen', exact: true }).click();
const field = page.getByRole('dialog', { name: 'Toevoegen' }).getByRole('textbox');
await field.fill('kpdj');
await shot('add');
await page.goBack();

// Week
await page.goto('/week');
await shot('week');

// Nakijken (Tom's lasagne waits to be checked)
await page.goto('/check');
await shot('check');

// Large screen: three-column week, check in a side panel
{
	const desk = await browser.newContext({
		baseURL: BASE,
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1,
		locale: 'nl-BE',
		timezoneId: 'Europe/Brussels',
		colorScheme: 'light',
		reducedMotion: 'reduce'
	});
	const wide = await desk.newPage();
	await wide.goto('/login');
	await wide.getByLabel('Naam van je gezin').fill(DEMO.family);
	await wide.getByLabel('Gezinscode').fill(DEMO.code);
	await wide.getByRole('button', { name: 'Aanmelden' }).click();
	await wide.getByRole('button', { name: DEMO.member, exact: true }).click();
	await wide.getByRole('heading', { name: 'Boodschappenlijst' }).waitFor();
	await wide.goto('/week');
	await wide.getByRole('heading', { name: 'Recepten & producten' }).waitFor();
	await shot('desktop-week', wide);
	await wide
		.getByRole('link', { name: /nakijken/ })
		.last()
		.click();
	await wide.getByRole('dialog', { name: 'Ingrediënten nakijken' }).waitFor();
	await shot('desktop-check', wide);
	await desk.close();
}

// Recepten and a recipe with sub-recipes
await page.goto('/recipes');
await shot('recipes');
await page.locator('a.tile', { hasText: 'Lasagne' }).click();
await page.getByRole('button', { name: 'Bewerken' }).waitFor();
await shot('recipe');
// The same recipe structured by an assistant, with the timeline open
await page.getByRole('radio', { name: 'Gestructureerd' }).click();
await page.getByRole('button', { name: /Tijdlijn/ }).click();
await page.getByRole('heading', { name: 'Bereiding' }).evaluate((el) => {
	el.scrollIntoView();
	window.scrollBy(0, -12);
});
await shot('recipe-structured');
await page.getByRole('radio', { name: 'Zoals geschreven' }).click();
await page.evaluate(() => window.scrollTo(0, 0));
// cooking: an ingredient set out, the first steps done, a timer running
await page.getByRole('button', { name: 'Koken' }).click();
await page.getByRole('button', { name: /Lasagnevellen/ }).click();
await page.getByRole('button', { name: 'Bolognese: Stap 1 klaar' }).click();
await page.getByRole('button', { name: 'Timer van een uur starten' }).click();
await page.locator('.step.current').scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, 120));
await shot('recipe-cook');
await page.getByRole('button', { name: 'Klaar met koken' }).click();
await page.getByRole('button', { name: 'Opnieuw beginnen' }).click();
await page.evaluate(() => window.scrollTo(0, 0));
await page.getByRole('button', { name: 'Bewerken' }).click();
await page.getByLabel('Naam', { exact: true }).waitFor();
await shot('recipe-edit');

// Recept plakken
await page.goto('/recipes/import');
await page.getByRole('textbox', { name: 'Recepttekst' }).fill(`Weeknight chicken fajitas

- 500 g chicken thighs, sliced
- 2 bell peppers
- 1 red onion
- 2 cloves garlic, minced
- 1 tsp smoked paprika
- 8 small flour tortillas
- a handful of fresh coriander
- 1 lime

Fry the chicken with the spices, add peppers and onion, serve in warm tortillas.`);
await page.getByRole('button', { name: 'Omzetten' }).click();
await page.getByRole('heading', { name: 'Nieuw recept' }).waitFor();
await shot('import');

// Gedeelde recepten
await page.goto('/public');
await shot('public');

// In de winkel: a few ticks, one not bought
await page.goto('/');
await page.getByRole('button', { name: /Start met winkelen|Verder winkelen/ }).click();
// the reminder about the lasagne that still needs checking
await page.getByRole('button', { name: 'Toch winkelen' }).click();
await page.getByRole('heading', { name: 'In de winkel' }).waitFor();
for (const name of ['Bananen', 'Tomaten', 'Paprika', 'Uien'])
	await page
		.getByRole('button', { name: `${name} afvinken` })
		.click()
		.catch(() => {});
await page
	.getByRole('button', { name: 'Koriander: niet gekocht' })
	.click()
	.catch(() => {});
await page
	.getByRole('button', { name: 'Uitverkocht' })
	.click()
	.catch(() => {});
await page.evaluate(() => window.scrollTo(0, 0));
await shot('shop');
// which shop: each has its own walking order
await page.getByRole('button', { name: /^Winkel: / }).click();
await page.getByRole('dialog', { name: 'In welke winkel?' }).waitFor();
await shot('shop-shops');
await page.goBack();
// ticking a product dated before offers its date (optional)
await page.getByRole('button', { name: 'Kippendijen afvinken' }).click();
await shot('shop-expiry');

// Klaar met winkelen: the loyalty card
await page.getByRole('button', { name: 'Klaar met winkelen' }).click();
await page.getByRole('heading', { name: 'Klaar met winkelen' }).waitFor();
await shot('card');

// Koppelingen (assistants)
await page.goto('/connections');
await shot('connections');

// Producten opruimen
await page.goto('/products');
await shot('products');

// Categorieën
await page.goto('/categories');
await shot('categories');

await browser.close();
stop();

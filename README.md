# MiseEnCart

_Mise en place, but for your cart: everything ready before you shop._

A self-hosted shopping list for a household, mobile first. Recipes act as presets, the whole family shares one live list, and the app quietly learns how you shop. It is deliberately **not** a pantry or stock-management app: you only ever type names.

And you can just ask: MiseEnCart has a built-in [MCP](https://modelcontextprotocol.io) server, so Claude or any other assistant can read the list, add things, plan the week and walk you through a recipe. [See below.](#ask-your-assistant)

<table>
<tr>
<td align="center" width="25%"><img src="docs/screenshots/list.png" alt="The shared list grouped by category, with regulars as chips and a banner for a meal still to check" width="190"><br><sub><b>List</b> · grouped by category</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/week.png" alt="The week menu with a carried-over meal, an expiry warning and a suggestion to move a meal" width="190"><br><sub><b>Week</b> · menu and expiry nudges</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/check.png" alt="Checking ingredients: to buy, and probably in stock with the reason" width="190"><br><sub><b>Check</b> · only what's missing</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/shop.png" alt="Shop mode: new products first, then the whole list in walking order with ticked items struck through" width="190"><br><sub><b>In the shop</b> · tick as you go</sub></td>
</tr>
</table>

## Highlights

- **It learns how you shop.** The order you walk through each shop you go to (a new shop borrows your usual one's order until it knows better, and if you forget to switch, it asks afterwards), what's usually still in the cupboard, your regulars and usual amounts, and your typos, nicknames and other names for products. Nothing to set up: there are no aisles, units or categories to maintain. Products get a category from their name, and the list is grouped by it at home so a missing group stands out; change it to what your family means, or let your assistant sort everything.
- **Plan the week, buy only what's missing.** Put recipes on days; the check screen merges every meal's ingredients and already unticks what you usually have, with the reason. Recipes can contain recipes (lasagne = bolognese + bechamel), pasted recipes are mapped to your own products (an English recipe even for a Dutch-speaking family), and an optional use-by date nudges you to move a meal ("Tacos to Monday?").
- **Talk to it.** A built-in [MCP](https://modelcontextprotocol.io) server lets Claude (claude.ai, the apps, Claude Code) or any other assistant read the list, add things, plan meals and import recipes, and a small endpoint takes "put milk on the list" from Home Assistant or Siri. A person always decides what's in the cupboard: assistants never put a meal's ingredients on the list.
- **One live list, built for the shop floor.** Every phone updates instantly. Adding forgives typos and shortcuts ("chiken" finds Chicken thighs), takes amounts and whole pasted lists. Shop mode keeps the screen on, keeps working without signal and shows your loyalty card at the till.
- **AI optional, data at home.** Everything works without any AI. The only optional call translates unknown ingredient names in a pasted English recipe for a Dutch or French family. One container with SQLite, nightly backups built in, and every learned value can be rebuilt from an event log. Nothing leaves your server unless you connect an assistant yourself.
- **Room for friends.** Host other families on the same server: invite-only, each with its own database. Families can share recipes with each other and on a public recipe page.

UI language: English, Dutch (Flemish) or French, per device (Settings → Language; by default the browser's language, else English; the server's `DEFAULT_LANGUAGE` can fix one for everyone; see [Languages](docs/HOSTING.md#languages)). Accent colour: green, or teal, blue, plum or berry per device (Settings → Colour; the server's `DEFAULT_ACCENT` sets the default). A family's product names stay in the language it types them in. Code and docs: English.

## A week with MiseEnCart

1. **Plan.** On _Week_, put recipes (or "Pizza night") on days. Anyone in the family can, and the app suggests what you haven't made in a while: late against how often you usually make it, or what you made around this time last year. Once you've checked what to buy, it points out another recipe that uses up the fresh leftovers ("Celery left over after the soup?"). Whatever isn't a meal goes in the family note under the week: "Who picks Friday's meal?", a to-do list for a party.
2. **Check.** _Check ingredients_ merges all new meals into one list of products: **To buy** is ticked, **Probably at home** is not ("Skipped 8 of the last 9 times"). Tick only what has run out. What's usually in the house is **learned** from what you untick here; there's nothing to set up. A few checks are enough for a product to move. Don't mark pantry items _optional_ in a recipe for this: optional means the dish works without it.
3. **Collect.** During the week everyone adds what they notice, from the round **+** anywhere in the app (or swipe up from the tab bar). Adding something that's already there raises the amount instead of duplicating it.
4. **Cook.** Open a meal's recipe from the week: amounts for the servings you need, sub-recipes spelled out, numbered steps, timers from the text ("20 min") and the screen stays on. Each recipe remembers how often and when you made it, and an optional note for next time ("less salt"). Ask your assistant to structure a recipe and it gets a second view: steps per part with their ingredients, a timeline for one cook and what to do while something simmers.
5. **Shop.** _Start shopping_ shows the whole list in the order you walk, with new products first ("No place yet"). Tick as you go, swipe left for _Not bought_ (with an optional reason). Whatever isn't bought stays on the list for next time.

The more you use it, the better the order, the suggestions and the search get. See [DESIGN.md](docs/DESIGN.md) for what it learns and how.

## Ask your assistant

<img src="docs/screenshots/connections.png" alt="Connections for assistants: one key per assistant, who it acts as, revocable" width="190" align="right">

Connect Claude (claude.ai, the desktop and mobile apps, Claude Code) or any MCP client to `https://your-server/mcp`, and it can read and change the family's list, week menu and recipes:

- _"Put milk, 2 onions and coffee on the list."_
- _"What's still on the weekly list?"_
- _"Plan four dinners we haven't had in a while."_
- _"Import this recipe: …"_ (pasted text, in any of the three languages)
- _"How do I make the lasagne for 9 people? Give me the steps."_
- _"Is anything about to expire? Should a meal move?"_
- _"Sort all our products into categories."_

Assistants that sign in through the browser (OAuth, such as custom connectors in claude.ai) only need that URL: you approve them in MiseEnCart, nothing to copy. Everything else gets a key from **Settings → Connections**, which shows the header to use and every address.

- **It acts as one family member**, chosen when you connect it, and what it changes shows up live on every phone.
- **You choose what it may do:** only read, read and add (good for a kitchen tablet or voice), or everything.
- **It only adds what you name.** Planning a meal never puts its ingredients on the list; someone in the house still checks the cupboard on _Check ingredients_. Near-matches come back as a question ("Tomato or Tomatoes?") instead of a duplicate product.
- **Off until you connect it.** The server only answers; nothing leaves it until a family member creates a connection, and revoking works immediately.

No MCP? `POST /api/add` takes plain text ("milk, bread") from Home Assistant, a Siri Shortcut or a script and answers with a sentence to read out; `GET /api/summary` feeds a [Homepage](https://gethomepage.dev) tile or a Home Assistant sensor. [docs/ASSISTANTS.md](docs/ASSISTANTS.md) has every client, the scopes and the privacy details.

<br clear="right">

## More screens

<table>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/add.png" alt="Quick add: 'chiken' finds Chicken thighs, already on the list" width="190"><br><sub><b>Add</b> · typos and shortcuts</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/recipe-structured.png" alt="A lasagne structured by an assistant: a timeline for one cook and steps with their ingredients" width="190"><br><sub><b>Structured</b> · optional, by your assistant</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/recipe-cook.png" alt="Cooking a lasagne: the bolognese's first step done, the second highlighted with a one-hour timer running" width="190"><br><sub><b>Cook</b> · steps and timers</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/import.png" alt="A pasted recipe mapped to the family's products, with two lines to choose" width="190"><br><sub><b>Paste a recipe</b> · matched to your products</sub></td>
<td align="center"><img src="docs/screenshots/shop-expiry.png" alt="Ticking a product in the shop offers an optional use-by date" width="190"><br><sub><b>Good until?</b> · optional, one tap</sub></td>
<td align="center"><img src="docs/screenshots/card.png" alt="After shopping: the loyalty card as a barcode" width="190"><br><sub><b>Done shopping</b> · your card at the till</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/public.png" alt="Shared recipes from families on the server, filterable" width="190"><br><sub><b>Shared recipes</b> · public page</sub></td>
<td align="center"><img src="docs/screenshots/recipes.png" alt="The recipe library with stars, ingredient counts and cooking times" width="190"><br><sub><b>Recipes</b> · your library</sub></td>
<td align="center"><img src="docs/screenshots/products.png" alt="Tidying products: a likely duplicate to merge, and every product with how it's used" width="190"><br><sub><b>Tidy up products</b> · merge, rename</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/entry.png" alt="An entry on the list: amount, and its category as a row of chips" width="190"><br><sub><b>Category</b> · yours, not the shop's</sub></td>
<td align="center"><img src="docs/screenshots/categories.png" alt="The family's categories as coloured labels, with how many products each" width="190"><br><sub><b>Categories</b> · rename, recolour, add</sub></td>
<td></td>
</tr>
</table>

On a laptop the week becomes a planning screen: drag recipes and products from the library onto a day or onto the live list, and check ingredients in a side panel.

<img src="docs/screenshots/desktop-week.png" alt="Week on a large screen: library, week and live list side by side">

Screenshots come from a demo family with eight weeks of made-up history (`npm run screenshots`).

## Running it

On a home server behind a reverse proxy that terminates HTTPS:

```sh
mkdir misencart && cd misencart
curl -fsSLO https://github.com/ThomasVanRiel/misencart/releases/latest/download/docker-compose.yml
curl -fsSL https://github.com/ThomasVanRiel/misencart/releases/latest/download/env.example -o .env
# set ORIGIN in .env to your public URL
docker compose up -d
docker compose logs misencart | grep "setup code"
```

The image (`ghcr.io/thomasvanriel/misencart`, amd64 and arm64) is published with every [release](https://github.com/ThomasVanRiel/misencart/releases); `docker compose pull && docker compose up -d` updates.

Open `/setup` with that code to create your family (a family name, a family code everyone in the house uses to sign in, and your name), and `/admin` to set the admin password you need to invite other families. On a phone, choose "Add to Home Screen" to install it as an app; `/welcome` (also shown above every invitation) explains the app to newcomers and has the steps for iOS and Android.

[docs/HOSTING.md](docs/HOSTING.md) walks through nginx + certbot, inviting friends, updating, backups and troubleshooting. [docs/ASSISTANTS.md](docs/ASSISTANTS.md) shows how to connect Claude, Home Assistant or Siri.

## Docs

|                                  |                                                                    |
| -------------------------------- | ------------------------------------------------------------------ |
| [Design](docs/DESIGN.md)         | What and why: principles, the weekly loop, what it learns, choices |
| [Screens](docs/SCREENS.md)       | Every screen: behaviour and visual style                           |
| [Assistants](docs/ASSISTANTS.md) | Connect Claude, Home Assistant, Siri or a script                   |
| [Hosting](docs/HOSTING.md)       | Docker, nginx + certbot, friends, updates, backups                 |
| [Data model](docs/DATA_MODEL.md) | Tables, event log, learning algorithms, sync                       |
| [MCP server](docs/MCP.md)        | How the assistant integration is built: tools, scopes, OAuth       |
| [Changelog](CHANGELOG.md)        | What changed in each release, and what to do when updating         |
| [Security](SECURITY.md)          | Reporting a vulnerability privately                                |

## Development

Needs Node 26 (see `.nvmrc`).

```sh
npm install
npm run dev          # http://localhost:5173
npm run verify       # lint + typecheck + unit tests
npm run test:e2e     # Playwright at 390×844 (first time: npx playwright install chromium)
npm run demo         # demo families with history; then DATA_DIR=test-results/demo-data npm run dev
npm run screenshots  # rebuild docs/screenshots from the demo data
```

SvelteKit + TypeScript, SQLite (better-sqlite3 + Drizzle), Server-Sent Events, an IndexedDB outbox for offline use. Built in the open with [Claude Code](https://claude.com/claude-code); [CLAUDE.md](CLAUDE.md) has the project conventions and all commands.

## License

[MIT](LICENSE)

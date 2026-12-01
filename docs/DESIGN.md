# MiseEnCart: design

*Mise en place, but for your cart. A shared shopping list for a household, with just enough intelligence to save time every week.*

This is the product in two pages: why it exists, how a week works, and what it learns. Screen by screen: [SCREENS.md](SCREENS.md). Under the hood: [DATA_MODEL.md](DATA_MODEL.md).

## The problem

Every Monday: plan meals for the week, work out what to buy, go to the shop. Today that happens in a shared Google Doc. It works, but:

- going through each recipe's ingredients and checking what's still in the cupboard is slow and error-prone;
- the list is in no particular order, so you zigzag through the shop;
- family members add things during the week ("salt is almost gone") in free text, so you get duplicates and spelling variants.

Grocery and pantry apps that do inventory, expiry tracking and stock levels exist, but they're overkill. **This is a tool to compile a shopping list, not to manage stock.**

## Principles

1. **Mobile first.** The phone is the main target. A large screen is for heavier editing.
2. **You only ever type names.** No categories, aisles, units or settings to maintain. The app learns the rest from what you do.
3. **Everything extra is optional.** Expiry dates, reasons for not buying something, recipe details: you *may* add them, you never *must*.
4. **One shared, live list.** Anyone in the family can add at any time. Changes appear on every phone instantly.
5. **Dutch UI, English input welcome.** The app speaks Dutch (Flemish usage), or English or French if the device asks for it. English recipes can be pasted and are mapped to your own products.
6. **AI optional, data at home.** Every feature works without an AI service. The learning is plain statistics over your own history, on your own server. The one optional AI call translates unknown ingredient names when pasting a recipe; assistants are something a family connects on purpose.

## How it works

### The weekly routine

1. **Plan** (tab *Week*). Drop recipes onto days. The app suggests meals you haven't made in a while. The menu is visible to the whole family and anyone can edit it; each meal shows who added it.
2. **Check ingredients** (*Nakijken*). The ingredients of all new meals are merged into one list (2 onions + 2 onions = 4 onions). They're split into **"Te kopen"** (ticked) and **"Wellicht in huis"** (unticked): things you usually skip, like rice or spices. Tick only what has run out. Optional ingredients start unticked. "Wellicht in huis" is learned per product from these decisions, so recipes don't need to say what's in the cupboard: *optioneel* on a recipe line means the dish works without it, not "we probably have it".
3. **The list** (*Lijst*) is always open. Recipe ingredients land there, next to whatever the family added during the week. Every line shows who added it and which meal it's for.
4. **Shop** (*In de winkel*). Big tap targets, screen stays on, the whole list sorted in **the order you walk through your shop**. Tick as you go. Swipe left for **"Niet gekocht"** (with an optional reason: sold out, too pricey, not needed). Anything not bought stays on the list. *Klaar met winkelen* shows your loyalty cards as barcodes for the till.

There are two lists: **Wekelijks** (the usual shop) and **Grote inkoop** (occasional bulk trips). Each one learns its own walking order: the bulk store is usually a different shop, so a bulk trip never changes the weekly order.

### During the week

- **Adding is one tap away from anywhere** (the round + button). Fuzzy search tolerates typos ("tomaaten"), shortcuts ("kpdj" → Kippendijen), amounts ("2 tomaten") and several items at once ("melk, brood, eieren").
- Adding something already on the list increases the amount instead of duplicating it.
- If someone adds a meal mid-week, its ingredients wait to be checked. *Start met winkelen* reminds you before you leave.
- **Meals stay where they are until a day is marked ✓ made or ✕ not made.** No daily upkeep. Meals not marked by the end of the week move to "Nog te maken" next week.
- **Optional expiry dates.** When you tick e.g. chicken in the shop, the app may offer a quick date ("te gebruiken tot di"). Meals then show their most urgent ingredient. If a meal is planned too late, the app suggests moving it ("Tacos naar woensdag?"). Meals can be dragged to reorder. Dates disappear once the meal is done. There's no stock tracking.

## What the app learns

Everything below is derived from a log of what people do. Nothing needs to be entered by hand.

| It learns | From |
|---|---|
| Walking order in the shop | The order items are ticked during trips |
| "Wellicht in huis" | How often an ingredient is unticked on the check screen |
| Regulars (milk, bread…) | Items bought in most recent weeks |
| Usual amount | The amount you usually buy |
| Synonyms (EN/NL, nicknames, typos) | Which product you pick after typing something |
| Suggestions | Recipes late against how often you usually make them, or made around this time last year; planned on their usual weekday when it's free |
| Leftover hint | A fresh product bought for one meal that another recipe also uses ("Nog selder over na de soep?") |

New items appear at the top of the shop list ("Nog geen plek") until they've been ticked once.

## Recipes

Recipes are presets: a name, a serving count, an optional time and ingredient lines ("600 g kippendijen"). Each line can be marked *optioneel*. You can type a recipe, or **paste one** (usually English): lines are parsed, translated and matched to your products. You confirm anything it isn't sure about. The original text is kept for cooking.

**Cooking.** Opening a recipe shows it to read, not a form: pick the number of servings and every amount follows (on screen only), sub-recipes are spelled out in place, and the method is split into numbered steps. *Koken* keeps the screen on; tap a step when it's done, tap "20 min" in a step to start a timer. What you tick off stays on that phone; it isn't stock and it isn't logged.

**Structured method (optional).** A family's assistant can structure a recipe (MCP): parts, steps linked to the ingredients they use, durations and waiting time, and what has to be done first. The recipe then offers _Zoals geschreven / Gestructureerd_ next to _Bereiding_: ingredients per part, chips with amounts in each step, a timeline for one cook with an estimate, and _Intussen_ hints ("while the bolognese simmers: the bechamel"). A setting per device opens recipes structured. The structure never changes ingredients or the list, is shared with the recipe, and is marked outdated when the recipe changes. The app itself never calls a model for this.

**Memory.** The recipe page shows what the week menu remembers: how often it was made, when last, the usual weekday if there clearly is one, and when it's next on the menu. *Volgende keer* is an optional family note ("minder zout") shown at the top the next time; it's offered at the end of cooking, never asked. The Recepten tab sorts on often picked, name, time or last made.

**Sub-recipes.** A line can be another recipe: lasagne = bolognese ×1 + bechamel ×1 + lasagnevellen. Type the recipe's name where you add ingredients. The check screen expands everything into products (scaled, merged with the rest); change the bolognese and every recipe using it follows.

**Shared recipes.** A family can switch on *Delen met iedereen* for a recipe. Every family on the server can then add it to their recipes and put it on their list, and it appears on a **public page** (`/public`, no sign-in needed) that can be filtered on name, author, ingredient and time. The author is a free-text name (pre-filled with the member's name); the family name is never shown. A family that adds a shared recipe gets a read-only copy matched to its own products, which follows the author's changes. If the author stops sharing, it quietly becomes the family's own recipe; *Eigen kopie maken* does that on purpose, to edit it.

## Tidying up

Because people only type names, duplicates happen ("Tomaat" next to "Tomaten"). *Producten opruimen* (from Instellingen) lists likely duplicates to merge, and lets you rename a product, edit its other names, merge it into another one, nudge its place in the walking order or remove it. Merging keeps the history of both, so nothing learned is lost.

## Phone first

Everything is designed for a phone at 390×844 and works the same on a larger screen. On a laptop the week gets a planning layout: three columns (library, week, live list) where recipes and products are dragged onto a day or onto the list, the check screen opens beside the week, and keyboard shortcuts get you around. It's an extra: the phone stays the reference, and anything you can do on a large screen you can also do on the phone.

## Not in scope

Stock levels, inventory counts, prices, nutrition, personal accounts with passwords (a family shares one code; each phone just picks a name), open sign-up.

## Assistants

A family can connect an assistant (Claude, Home Assistant, a script) through MCP: in *Instellingen → Koppelingen* a member makes a labelled key per assistant, choosing who it acts as and what it may do (read; read and add; everything). An assistant can add what someone names and plan meals, but it never puts a meal's ingredients on the list: like a meal planned in the app, the meal waits until someone in the house goes through the check screen. Nothing leaves the server by itself, but what a connected assistant reads goes to whoever runs that assistant; the screen says so, and keys can be revoked any time. Assistants that sign in through the browser (claude.ai) ask for the same thing on an approval screen; what they get shows up as a key under Koppelingen. Voice assistants that don't speak MCP (Home Assistant, Siri) can add to the list with one HTTP request. Setup: [ASSISTANTS.md](ASSISTANTS.md); how it's built: [MCP.md](MCP.md).

## Several families on one server

One server can host several families (friends who don't self-host). Each family has its own list, recipes, learning and family code, in its own database file; nothing is shared between families except recipes a family explicitly shares. Families sign in with their family name and code. Whoever runs the server invites new families from `/admin` (its own password, separate from any family) with a one-time link. Recipes a family shares appear for every family, and on a public page without the family's name.

## Technology (summary)

Self-hosted on a home server behind a reverse proxy with HTTPS. One small TypeScript web app (SvelteKit) with a SQLite database, installable on phones as a home-screen app. Live updates between phones; shop mode keeps working with poor signal. Access is protected by a family name and family code, which set a long-lived cookie per device. Each device picks a family member's name once. Hosting: [HOSTING.md](HOSTING.md). Details: [DATA_MODEL.md](DATA_MODEL.md), [ROADMAP.md](ROADMAP.md).

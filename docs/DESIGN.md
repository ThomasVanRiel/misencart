# MiseEnCart: design

_Mise en place, but for your cart. A shared shopping list for a household, with just enough intelligence to save time every week._

This is the why: the problem, the principles, how a week works and the choices behind it. Screen by screen: [SCREENS.md](SCREENS.md). Tables and algorithms: [DATA_MODEL.md](DATA_MODEL.md).

## The problem

Every week: plan meals, work out what to buy, go to the shop. Before this app that happened in a shared Google Doc. It worked, but:

- going through each recipe and checking what's still in the cupboard was slow and error-prone;
- the list was in no particular order, so you zigzagged through the shop;
- family members added things during the week in free text, so you got duplicates and spelling variants.

Pantry apps with inventory, stock levels and expiry tracking solve a bigger problem than this one, and ask for upkeep nobody keeps up. **This is a tool to compile a shopping list, not to manage stock.**

## Principles

1. **You only ever type names.** No categories, aisles, units or settings you have to maintain. Everything else is learned from what the family does, or optional with a sensible default.
2. **Optional means optional.** Expiry dates, not-bought reasons, recipe times and notes: you _may_ add them, a flow never waits for them.
3. **A person decides what's in the cupboard.** The app proposes, someone in the house confirms. Nothing (a rule, a model, an assistant) puts a meal's ingredients on the list by itself.
4. **Phone first, shop floor first.** Designed for 390×844 with big targets; shop mode keeps the screen on and keeps working without signal. A large screen is an extra, never a requirement.
5. **One shared, live list.** Anyone in the family adds at any time; every phone updates at once.
6. **Data at home, AI optional.** The learning is plain statistics over the family's own history, on its own server. Every feature works without a model.
7. **Three languages.** The UI is English, Dutch (Flemish usage) or French, per device. The family's names stay in the language it types them in (the family language, set when the family is created); a pasted English recipe is mapped to a Dutch family's own products.

## The weekly loop

1. **Plan** (_Week_). Put recipes or free text ("Pizza night") on days. Anyone can; each meal shows who added it. The app suggests what you haven't made in a while.
2. **Check** (_Check ingredients_). The ingredients of all new meals merge into one list (sub-recipes expanded, 2 + 2 onions = 4). They start split into **To buy** (ticked) and **Probably at home** (unticked, with the reason: "Skipped 8 of the last 9 times"). Tick only what has run out. This is the one moment the app asks a person to think, and every decision teaches it.
3. **Collect** (_List_). During the week everyone adds what they notice, from the round **+** anywhere. Adding something already there raises the amount instead of duplicating it.
4. **Shop** (_In the shop_). The whole list in the order you walk, new products first. Tick as you go; swipe for _Not bought_. Whatever isn't bought stays on the list. The loyalty card is one tap away at the till.
5. **Cook.** A recipe opens to read, not as a form: servings that scale, sub-recipes spelled out, numbered steps, timers from the text.

Meals stay on their day until someone marks them made or not made; unmarked meals carry over to next week as _Still to make_. Nothing needs daily upkeep.

Two lists, **Weekly** and **Big shop** (the occasional bulk trip, usually another shop). Each shop has its own walking order: each list starts in a shop of its own, and a family that shops in more than one place adds a shop in shop mode ("Different shop?"), shared by both lists. A new shop borrows the order of the one you usually go to until its own trips take over; when the order you ticked fits another shop much better, the app asks "Were you in …?" once.

## What it learns

Everything below comes from an append-only log of what people do; nothing is entered by hand, and all of it can be rebuilt from the log.

| It learns | From |
|---|---|
| Walking order, per shop | The order items are ticked during trips (batch-ticking after the fact is ignored) |
| "Probably at home" | How often a product is unticked on the check screen |
| Regulars and usual amounts | What's bought in most weeks, and in what amount |
| Other names (typos, nicknames, English) | Which product you pick after typing something |
| Meal suggestions | Recipes late against how often you usually make them, or made around this time last year |
| Leftover hint | A fresh product bought for one meal that another recipe also uses |

Cold start is handled by small built-in seeds (pantry staples start as "probably at home", vegetables early and frozen late in the shop) that the family's own history quickly overrides. Learning is per family and stays on the server.

## Recipes

Recipes are presets: a name, optional servings and time, and ingredient lines ("600 g chicken thighs"). A line can be _optional_: the dish works without it. A line can also be another recipe (lasagne = bolognese + bechamel + lasagne sheets); change the bolognese and every recipe using it follows. Recipes are typed, or pasted (English, Dutch or French) and matched to the family's products, with the family confirming anything uncertain.

Each recipe remembers how often and when it was made, and holds an optional _Next time_ note ("less salt"). An assistant can add a **structured method** (parts, steps linked to their ingredients, waits, a timeline for one cook); it's a second view, never required, and never changes ingredients or the list.

## Assistants

A family can connect Claude or another assistant over MCP, or a voice client over one HTTP endpoint. Each connection acts as one family member, with a scope the family picks (read; read and add; everything), and can be revoked at any time. Assistants follow the same rules as the app: they take names, and they never put a meal's ingredients on the list. A meal planned by an assistant waits on _Check ingredients_ like any other. Setup: [ASSISTANTS.md](ASSISTANTS.md); how it's built: [MCP.md](MCP.md).

## Families and sharing

One server can host several families (friends who don't self-host). Each family has its own database file, list, recipes, learning and family code; whoever runs the server invites families from `/admin`. The one thing that crosses families is a recipe a family chooses to share: others can add a read-only copy matched to their own products, and it appears on a public page under a free-text author name, never the family's name.

## Choices and why

- **No aisles, and categories only for reading.** Aisles would need upkeep for every product, and they're wrong per shop anyway. The tick order of real trips gives a better walking order for free, so shop mode never sorts by category. At home, while adding, the list is grouped by category and alphabetical within, so you see at a glance what's there ("no dairy yet?"); a device can switch to last added first, to see what just came on. Categories are the family's own: buttermilk can be a baking ingredient in one house and dairy in the shop. They come from the product's name, a family member or an assistant, and nobody ever has to pick one.
- **A check screen instead of automation.** Only someone in the kitchen knows if there's rice left. Making that a quick, pre-filled confirmation (rather than a stock count) keeps it honest and cheap, and the decisions are exactly the data the app needs.
- **_Optional_ is about the dish, not the cupboard.** What's usually in stock is learned per product from the check screen, so recipes don't have to encode it.
- **A family code, not accounts.** A household shares one code; each phone picks a name once. No passwords to forget, and "who added this" still works.
- **An event log as the source of truth.** Learning becomes pure functions over history, testable and tunable, and a change to an algorithm can be replayed over everything (`npm run recompute`).
- **One database file per family.** Isolation by construction, simple backups and restores, and no cross-family queries to get wrong.
- **Optimistic and offline.** The shop is where signal is worst; a tick must never be lost, so mutations queue on the phone and replay with their real time.

## Not in scope

Stock levels, inventory counts, a pantry view, prices, nutrition, personal accounts with passwords, open sign-up.

## Not built yet

- "Te duur" twice → suggest the bulk list for that product (once, dismissable).
- Data export and import (JSON).
- An accessibility pass: screen-reader labels, focus order, reduced motion.
- A kitchen device: an always-on, add-only screen (an `add`-scope token already covers access).
- Ready-made voice setups: a Home Assistant intent and a shareable Siri Shortcut on top of `POST /api/add`.

## Technology

One SvelteKit (TypeScript) process serves the UI and API, with SQLite per family, Server-Sent Events for live updates and an IndexedDB outbox for offline use. It runs as one Docker container behind the household's own reverse proxy with HTTPS, and installs on phones as a home-screen app. Hosting: [HOSTING.md](HOSTING.md).

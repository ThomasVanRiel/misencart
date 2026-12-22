# Data model and learning logic

Guiding rule: **users only type names**. Everything else is either optional input or *derived* from an append-only event log. Derived values are cached in tables and can be dropped and recomputed from the log at any time.

Code, tables and identifiers are in English. UI strings are translated (English, Dutch, French).

## Families and files

Every family has its own SQLite database (`$DATA_DIR/households/<slug>.db`; a pre-multi-family install keeps `$DATA_DIR/misencart.db`). All tables below live in a family's database, so learning is per family. A small system database (`$DATA_DIR/system.db`, migrations in `drizzle-system/`) lists the families:

| Table | Columns | Notes |
|---|---|---|
| `households` | id, name, normalized_name, slug, file, is_admin (unused), created_at, disabled_at | Sign-in looks up the family by normalized name. |
| `invites` | id, token_hash, created_at, expires_at, used_at, household_id | One-time links (14 days); only a hash of the token is stored. |
| `system_settings` | key, value | The admin password hash (scrypt). |
| `admin_sessions` | id, token_hash, created_at, last_seen_at | Sessions for `/admin` (30 days unused → signed out); a new admin password signs all out. |
| `public_recipes` | id, household_id, source_recipe_id, name, normalized_name, author, normalized_author, servings, minutes, instructions, icon, structure, slug, created_at, updated_at, removed_at | Shared recipes: a snapshot of the author family's recipe. Unique per (household, source recipe); republished on every save (`updated_at` changes). Hidden when removed or when the family is disabled. |
| `oauth_clients` | id, name, redirect_uris, secret_hash, created_at, last_used_at | OAuth clients from dynamic registration (e.g. claude.ai). Server-wide; what they get is an `api_tokens` row in the family that approved. Never-used clients are pruned after a day. |
| `public_recipe_slugs` | slug, public_recipe_id, created_at | Every slug a shared recipe ever had, so old links redirect; never reused (see "Shared recipes"). |
| `public_recipe_lines` | id, public_recipe_id, position, name, normalized_name, qty, component_id, multiplier, optional | A product *by name* (each family matches it to its own products), or a sub-recipe (`component_id` → another shared recipe). |

The session cookie is `<household id>.<token>`; the session itself lives in the family's database. Live updates (SSE) and the offline outbox are scoped per family.

## Tables

SQLite, managed with Drizzle migrations. All ids are integers unless noted; all timestamps are UTC ISO strings.

### People and access

| Table | Columns | Notes |
|---|---|---|
| `members` | id, name, created_at | Family members. No passwords. Picked once per device. |
| `sessions` | id, member_id, token_hash, created_at, last_seen_at, user_agent | Created after signing in with the family name and family code. Long-lived cookie (1 year), expiry extended on use (at most daily). Only a SHA-256 of the token is stored. |
| `api_tokens` | id, label, member_id, scope, locale, token_hash, created_at, last_used_at, revoked_at | Agent (MCP) tokens, one per agent, created in Settings → Connections. `scope` is `read`, `add` or `full`. `locale` is the language of the device that created it (prompts, spoken answers). The token (`mc_<familyId>_<secret>`) is shown once; only a SHA-256 is stored. Revoking sets `revoked_at` (the row stays). Events written with a token carry its id as `payload.tokenId`. |
| `settings` | key, value | Family code hash (scrypt; called `pin` in code) and `language`, the family's language (see [Family language](#family-language)). |

### Products and recipes

| Table | Columns | Notes |
|---|---|---|
| `items` | id, name, normalized_name, created_at, archived_at, category_id, category_source | A product: "Uien", "Wc-papier". `normalized_name` = lowercase, accents stripped, trimmed. `category_source` `user`\|`agent` = picked (a null `category_id` then means "none"); null = automatic, from the name. See "Categories". |
| `categories` | id, name, normalized_name, key, hue, position, created_at, archived_at | The family's own categories ("Zuivel", "Bakspullen"), seeded once with the defaults. `key` (defaults only) links one to its word stems, so a renamed default keeps its products. `hue` 0–359 is the badge colour. Removing archives it. |
| `item_aliases` | id, item_id, alias, normalized_alias, source (`user`\|`import`\|`search`), created_at | "onions", "ui", "koriander" typo variants. Learned from search picks and import confirmations. |
| `recipes` | id, name, normalized_name, servings, minutes, original_text, instructions, linked_public_id, linked_version, icon, linked_icon, note, note_by, note_at, stars, structure, created_at, updated_at, archived_at | `original_text` keeps a pasted recipe as-is. `minutes` is the optional time. `note` is the family's optional *Next time* note (with who wrote it and when); also settable on a linked recipe, never shared. `stars` is the family's optional 1–5 rating (null = not rated); also settable on a linked recipe, never shared. `structure` (JSON) is the method as parts and steps, written by an assistant; see "Recipe structure". `icon` is the family's optional icon pick (null = chosen from the name, `src/lib/recipe-icons.ts`; also settable on a linked recipe). `linked_public_id` set = a shared recipe from another family: read-only, re-matched when `public_recipes.updated_at` differs from `linked_version`. |
| `recipe_ingredients` | id, recipe_id, item_id, qty, qty_text, optional (bool), position, linked_name | `qty_text` keeps the raw line ("a small bunch"). `linked_name`: the shared name a linked line was matched from, so a re-match keeps the family's product (also after a merge). |
| `recipe_photos` | recipe_id, type, data, version, member_id, updated_at | The family's optional photo of the result, one per recipe (also on a linked recipe), never shared. Resized on the device (WebP, else JPEG, at most 1600 px and 500 KB, metadata dropped) and checked by its first bytes on the server. Apart from `recipes` so recipe lists never load the bytes. `version` changes with each upload and is part of the URL (`/api/recipes/<id>/photo?v=…`), so the browser keeps the photo for good. |
| `recipe_components` | id, recipe_id, component_id, multiplier, optional, position | Sub-recipes. `position` shares the numbering with `recipe_ingredients`. No loops, at most 5 levels deep. |

Units: `g`, `kg`, `ml`, `l`, `el`, `tl`, `bosje`, `handvol`, `blik`, `pot`, `pak`, `zak`, `bakje`, or `null` for a count of pieces (`src/lib/quantity.ts`). These codes are what is stored; they never change with the language. On screen a unit is shown in the device's language (`units` in `src/lib/i18n/{nl,en,fr}.ts`: `el` is "tbsp" or "c. à s."). The parsers (add sheet, recipe import, step timers) read the words of every language at once (`src/lib/i18n/words/`), so nothing needs configuring per server: "2 blikjes", "2 cans" and "2 boîtes" are all `{value: 2, unit: 'blik'}`. A word must mean the same in every language that has it (`words.spec.ts`), and every on-screen label must be one of its unit's words, so an amount shown can be edited and read back. Imperial units are converted at import (cup → g/ml using a small table per ingredient type).

### Lists

| Table | Columns | Notes |
|---|---|---|
| `lists` | id, kind (`weekly`\|`bulk`), name, shop_id | Two rows, seeded. `shop_id`: the shop its next trip starts in (the last one used); the list shows that shop's walking order. |
| `shops` | id, name (nullable), home_list_id (nullable), created_at, archived_at | Each has its own walking order, shared by both lists. Every list starts with its own unnamed shop (`home_list_id`, "Usual shop"), offered only on that list; named shops are offered on both. Names are unique (normalized). See "Which shop". |
| `list_entries` | id, list_id, item_id, qty (JSON), status (`open`\|`bought`\|`not_bought`), not_bought_reason (`sold_out`\|`too_pricey`\|`not_needed`\|null), not_bought_at, created_at, updated_at | At most one `open` entry per (list, item): adding again merges quantities. |
| `entry_sources` | id, entry_id, member_id, meal_id (nullable), added_at | Who/what put it there. Shown as "Curry, Tacos" or "By Alice, Bob". Removing a meal clears its meal_id here (the entry stays, shown by who added it). |

Quantities (`qty`) are a JSON array of `{value, unit}` parts, so different units can coexist; `[]` means no amount given. Merging: same unit → add; different units → keep both ("600 g + 1 pack"); no unit + no unit → add counts; an unspecified amount leaves the other side unchanged (two people adding "milk" gives one entry, "By Alice, Bob"). See `src/lib/quantity.ts`.

### Week menu

| Table | Columns | Notes |
|---|---|---|
| `meals` | id, date (nullable), position, recipe_id (nullable), title, multiplier, added_by, status (`planned`\|`made`\|`skipped`), status_at, created_at | Free-text meals allowed ("Pizza-avond", "Restjes"). `position` orders meals within a day. `date` null = a one-off recipe added from the add sheet (straight to checking, not on the week menu). `id` is AUTOINCREMENT: entry sources and events keep meal ids, so a removed meal's id is never handed to a new one. |
| `day_notes` | date (PK), note, member_id, updated_at | The family's note on a day ("Grandma visits"), one per day, at most 200 characters. Not a meal: the day stays free. `member_id`: who wrote it last. |
| `family_note` | id (always 1), note, member_id, updated_at | The family's free note on the week menu, a markdown subset (`src/lib/markdown.ts`), at most 2000 characters. `member_id`: who wrote it last. |
| `meal_checks` | id, meal_id, item_id, decision (`buy`\|`have`), decided_by, decided_at | Result of the check screen. A meal is "checked" once it has a decision for each ingredient. |
| `expiries` | id, item_id, entry_id (nullable), meal_id (nullable), date, kind (`use_by`\|`best_before`), created_by, created_at | Optional; one active date per product (the latest set wins). `meal_id`: dated from that meal's sheet; a product dated for a meal counts for it even if it isn't in the recipe (or the meal is free text). Cleared when a meal using it is made/skipped and no other planned meal needs the product, or when the date is before the current week. Removing a meal keeps its dates, with `meal_id` cleared. |

### Loyalty cards

| Table | Columns | Notes |
|---|---|---|
| `loyalty_cards` | id, name, code, format (`code128`\|`ean13`\|`qr`), position, shop_id (nullable), created_at | Shown after "Done shopping" and on /cards. Codes are not copied into the event log. Optional `shop_id`: showing that card after a trip in another shop moves the trip there. |

### Trips and the event log

| Table | Columns | Notes |
|---|---|---|
| `trips` | id, list_id, shop_id, started_at, ended_at, discarded (bool) | Starts with "Start shopping"; ends with "Done shopping" or after ~60 min without ticks. |
| `events` | id, at, member_id, type, list_id, item_id, entry_id, meal_id, trip_id, payload (JSON) | Append-only. Source of truth for all learning. |
| `applied_mutations` | id (client-generated), at, result (JSON) | Makes replayed mutations idempotent. |

Event types: `recipe_saved`, `recipe_archived`, `recipe_published`, `recipe_unpublished`, `recipe_linked`, `recipe_unlinked`, `recipe_synced`, `recipe_icon_set` (payload: icon, previous), `recipe_note_set` (payload: note, previous), `recipe_stars_set` (payload: stars, previous), `recipe_photo_set` (payload: recipeId, bytes, type; not the photo), `recipe_photo_removed`, `recipe_structured` (payload: the structure or null, part and step counts), `item_created`, `item_renamed`, `item_merged`, `item_archived`, `alias_added`, `alias_removed`, `order_nudged`, `entry_added`, `entry_qty_changed`, `entry_removed` (payload: the entry and its sources), `entry_restored` (an undone removal, from the toast or _Recent verwijderd_, sources kept; once per removal), `entry_ticked`, `entry_unticked`, `entry_not_bought`, `check_decision`, `meal_added`, `meal_moved`, `meal_marked`, `meal_removed`, `meal_recipe_linked` (a free-text meal got a recipe), `day_note_set` (payload: date, note, from), `family_note_set` (payload: note, from), `trip_started` (payload: shopId), `trip_ended` (payload: shopId, suggestShop), `shop_created`, `shop_renamed`, `shop_set` (a list's shop changed, also mid-trip), `trip_shop_set` (a finished trip moved to another shop), `search_pick` (payload: query, picked item), `import_confirm` (payload: source line, item), `expiry_set`, `card_saved`, `card_removed`, `api_token_created`, `api_token_revoked`, `category_created`, `category_renamed`, `category_hue_set`, `category_removed` (payload: categoryId and the name or hue), `item_category_set` (payload: categoryId, previous, source), `family_language_set` (payload: from, to).

Merging products ("Tidy up products") is the one place history is rewritten: the duplicate's events are re-pointed to the kept product (so skip rates, usual amounts and walking order keep counting them) and an `item_merged` event records it. Manual walking-order nudges are `order_nudged` events, replayed by `recompute` in time order with the trips.

### Derived (cache)

`item_stats`: item_id, shop_id, order_pos (0..1), order_weight, gap_score, updated_at. The walking order per shop: updated when a trip ends, rebuilt from all trips and nudges by `recompute`.

`recipe_flat`: recipe_id, item_id, qty, optional, position. Every product a recipe needs with sub-recipes expanded: amounts scaled by the multipliers and merged per product; a product is optional only if every use is optional. Rebuilt for a recipe and everything that uses it whenever one is saved, linked or merged, and fully by `recompute`. The check screen, the week view and expiry dates read this table.

Skip rates, regulars and usual amounts are computed from the event log when needed (a family's data is small), so they need no cache. `npm run recompute` rebuilds every derived table (walking order, `recipe_flat`, learned search aliases) from the event log.

## Learning logic

All thresholds are constants in one file (`src/lib/server/learning/config.ts`) and covered by unit tests.

### Walking order (per shop)

1. During a trip, collect `entry_ticked` events in time order: t1…tn.
2. **Discard the trip** for ordering if it looks like batch-ticking: more than 50 % of ticks fall within any 60-second window, or n < 3.
3. For each ticked item, the observed position is `p = rank / (n − 1)` (0 = entrance, 1 = checkout).
4. Update with an exponentially weighted average: `order_pos = order_pos + α · (p − order_pos)`, α = 0.35 (recent trips count more, so layout changes are picked up in a few trips). Increment `order_weight`.
5. **Gaps** (visual separators, no names): within a trip, an inter-tick gap > 2.5 × the trip's median gap marks a boundary. Each item keeps an EWMA "boundary before" score (same α); a separator is drawn before an item whose score is ≥ 0.5.
6. **New items** (no `order_weight`): shown in a "No place yet" group at the top. Before the first trip, estimate a position from (a) an alias/word overlap with a placed item ("rode uien" → Uien), else (b) a small built-in category seed (vegetables early, frozen late), else (c) the middle.

### Which shop

A trip teaches the walking order of its shop (`trips.shop_id`), so the algorithm above runs per shop: `recompute` groups trips by shop, and nudges carry the shop in their payload (older trips and nudges without one count for their list's unnamed shop).

- **Picking.** A trip starts in its list's shop (`lists.shop_id`, the last one used). In shop mode the shop can be changed or added ("Different shop?"); changing it mid-trip moves the open trip, and the ticks made so far count for the new shop. A family that never adds a shop never sees one.
- **Cold start.** Products the list's shop hasn't placed borrow a position from the other shops this list was shopped in (most trips first): mapped onto this shop's order by interpolating between the nearest products both have placed (`borrowPositions`), or taken as is when they share none. Borrowed positions count as placed but draw no separators. Only products no shop placed stay in "No place yet". A shop the list was never shopped in lends nothing, so each list's own unnamed shop keeps its order to itself.
- **"Were you in …?"** When a trip ends, before it is learned, its tick order is compared with the order of every shop the list offers: Spearman rank correlation over the products both placed, needing at least 8 (`shopFit`). When the chosen shop fits worse than 0.3 and another shop fits at least 0.6 and 0.4 better, `end_trip` names that shop and the Done shopping screen asks once (`suggestShop`; batch-ticked trips never ask). Saying yes, or showing a loyalty card linked to another shop, moves the trip (`trip_shop_set`) and replays every trip, so the first shop's order is as if the trip never happened there. The list follows when it was its latest trip.

### "Probably at home"

- On the check screen, each ingredient gets a decision: `buy` or `have`.
- `skip_rate` = share of `have` in the item's last 10 decisions; needs `skip_n ≥ 3`.
- `skip_rate ≥ 0.6` → starts in "Probably at home" (unticked); otherwise in "To buy" (ticked).
- Recipe ingredients marked `optional` always start unticked.
- There is no per-product setting: the skip rate is how the app knows what's in the cupboard. `optional` on a recipe line means "the dish works without it", not "probably in stock".
- Cold start: a seed list of pantry staples (salt, pepper, oil, flour, sugar, rice, pasta, spices…, in every language) starts as `have`.
- Show the reason: "Skipped 9 of the last 10 times", "bought 2 weeks ago".
- Products already on the list are shown in their own group ("Already on the list"), ticked: the recipe's amount is added. Unticked = shared: the meal is linked to the existing entry and the amount stays. These lines don't count as skip decisions.

### Regulars

`regular_score` = share of the last 8 weeks in which the item was bought on that list. ≥ 0.6 and not currently on the list → suggested as a "Regulars not on the list yet" chip.

### Usual amount

Most frequent quantity in the last 10 purchases; shown as a hint ("Usually ×2") while adding. It is never filled in: something added without an amount stays without one.

Planned: the most frequent list in the last 10 additions as the default list, and "Te duur" twice within 2 months → suggest the bulk list once (dismissable).

### Search and aliases

- Client-side fuzzy search over items + recipes + aliases (all are small; send them to the client and cache).
- Two matchers combined: typo-tolerant (e.g. uFuzzy with edit distance) and subsequence ("kpdj" → kippendijen, "chth" → chicken thighs). Normalize case and accents.
- Ranking: match score, then frequency (last 8 weeks), then recency.
- Input parsing: leading/trailing amounts (`2 tomatoes`, `tomatoes 2`, `tomatoes x2`, `600 g chicken`, in every language); commas/newlines split into several items.
- Picking a result for a query that isn't already a name/alias records a `search_pick`; after it happens twice (or once when confirmed via "Did you mean …?"), the query becomes an alias. Queries under 3 characters and prefixes of the product's name are never learned (prefix search finds them anyway).
- "Create new" is always last. If a close match exists (similarity above threshold), it shows "Did you mean …?".

### Family language

What language the family's names are in (`settings.language`, `src/lib/server/db/language.ts`). The screens follow each device instead. Set from the device that creates the family, changeable in Settings (`family_language_set`); families from before it existed are Dutch (migration 0019). It decides the staples and default categories a new family starts with, what a pasted recipe's ingredients are named (below), and what the MCP server tells assistants to name new things in. The name seeds (walking order, categories, freshness, recipe icons) know Dutch and English words whatever the setting.

### Recipe import

1. Split pasted text into ingredient lines and the rest (instructions). If the text includes schema.org Recipe JSON-LD, use that.
2. Per line: parse amount/unit, strip preparation notes ("finely chopped"), keep `qty_text`.
3. Name the product in the family's language: an English family keeps the pasted name; a Dutch family gets the built-in EN→NL dictionary of common ingredients first; Dutch and French families can use the optional LLM fallback (configured by environment variable; off by default).
4. Fuzzy-match against items/aliases → `known` / `new` / `choose` (shown as Known / New / Choose; ambiguous: show top 2).
5. On save, record `import_confirm` events and add English names as aliases.

### Week rollover

Weeks start on Monday. Meals stay in place until marked `made` or `skipped`. At rollover, `planned` meals from past days move to a "Still to make" group in the new week (their ingredient decisions and expiries are kept). Expiries linked to made/skipped meals are deleted.

### Meal suggestions ("Not made in a while")

`suggestMeals` (`learning/suggest.ts`, constants in `config.ts`) over each recipe's `made` dates. Never a recipe made in the last 14 days or already planned this week.

- **Rhythm**: the median gap between made dates, from 3 dates on. Suggested once 1.5 gaps late; score = days since / gap (max 4). Chip: "9 wk · usually every 3 wk".
- **No rhythm** (made once or twice): suggested after 3 weeks; score = weeks / 3 (max 1.5, so a known rhythm wins).
- **Season**: made within 21 days of today's date in an earlier year (at least 300 days ago). Suggested even when not late; +2 to the score. Chip: "this time of year".
- Best 5 by score, then longest ago. Tapping a chip plans the recipe on its usual weekday (`usualWeekday`) when that day is still ahead this week and free, else the first free day.

### Leftover hint

`leftoverHint` (`learning/overlap.ts`): one card on the week, under the expiry suggestion and only when there's no expiry suggestion. Input: products checked "buy" for meals planned from today on, so nothing shows before *Check ingredients*. A product counts when it's fresh: in the fruit/vegetables/herbs or fresh dairy group of `CATEGORY_SEED` (minus produce that keeps, like onions, garlic, potatoes and hard cheese) or it has a date. A product bought for two planned meals is already used twice and doesn't count. The hint names the recipe sharing the most of those products with one meal; never a planned recipe or one made in the last 7 days; ties go to the recipe made most often. *Not now* hides it on that device (local storage); planning the recipe or the meal being made also removes it.

### Recipe structure

Not learned and not derived: an assistant writes it through MCP `set_recipe_structure`, and `validateStructure` (`src/lib/structure.ts`) checks it against the recipe's own lines before it's stored.

- **Parts** (at most 12), each with an id and a name. A part is either a sub-recipe (`recipe` = that line's ref, no steps: its own structure or written method fills it) or a list of steps.
- **Steps** (at most 80): text in the recipe's language, `uses` (line refs "L1"… with an optional prep such as "fijn gesneden"), `minutes`, `handsOff` (waiting), `after` (step or part ids; null = after the previous step of its part, [] = can start right away). Ids are unique; `after` may not form a loop.
- **Stale**: `source` is a fingerprint of which product or sub-recipe each line is, plus the method (not amounts or servings). When the recipe changes, the structure is kept but reported stale (`get_recipe` `structure_status`, `CookRecipe.structureStale`).
- It never changes the ingredients: the list, the check screen and `recipe_flat` ignore it.
- **Shared recipes** carry a current structure (`public_recipes.structure`; a stale one isn't shared). Shared lines keep the recipe's line order, so refs carry over; on link and sync the copy's structure is checked against the family's lines (`adoptStructure`) and dropped if it doesn't fit. A linked recipe can't be restructured; _Make my own copy_ keeps it.

### Recipe history

Shown on the recipe page and in MCP `get_recipe` (`src/lib/server/recipes/history.ts`), from `meals`: times made (status `made`), the last day made, the next day it's planned (today or later). *Usually on Friday* (`usualWeekday`, `learning/habit.ts`): of the days it was made in the last 365 days, at least 3, one weekday holding ≥ 50 % and no tie at the top; otherwise nothing is shown. The Recipes tab sorts on the last day made.

### Categories

A small badge on the list (not in shop mode) to see at a glance what kind of things are on it. Never used for ordering or grouping. `src/lib/server/categories/categories.ts`; the seed in `learning/categories.ts`.

- **Defaults.** A family starts with *Fruit & veg, Bread, Meat & fish, Deli, Dairy, Pasta & rice, Baking, Tins & sauces, Frozen, Drinks, Household* (`CATEGORY_DEFAULTS`, inserted once by the seed, in the family's language). It can rename, recolour, add and remove them.
- **Which category** (`effectiveCategory`), strongest first:
  1. A family member's pick (`category_source = user`), also "none". Always applies.
  2. An assistant's pick (`agent`). Replaces the name's guess and earlier assistant picks; never a member's pick, unless the call says a member confirmed it in the conversation (MCP `set_categories` with `override_family`), and then it is stored as the member's.
  3. The name: word stems per default, Dutch and English (`seedCategoryKey`, same matcher as the walking-order seed: a stem on the name's last word wins, as names end in what the product is, "chicken stock"; then the longest stem; plus compounds: a stem of 4+ letters also matches the end of a word, "stoofvlees" → Meat & fish), mapped to the active category with that `key`. Not stored, so a rename of the product re-guesses. Spices and snacks have no default, and their stems beat a shorter match ("paprikapoeder" is not a vegetable).
- Removing a category sends its products back to automatic. Merging products keeps the kept product's pick, or takes the duplicate's when it had none.

### Missing categories ("Nothing yet from Dairy")

`missingCategories` (`learning/missing.ts`): under the list, the categories usually bought on that list that nothing on it is in now. Usual = bought on ≥ 60 % of the last 6 trips on that list, counting only trips with at least 4 ticks (a top-up doesn't count), and needing 3 such trips (cold start: no hint). A product counts with its category today. At most 3, in the family's category order.

### Expiry warnings

For each planned meal, take the earliest `use_by` among its linked expiries. If it's earlier than the meal's date → warning, and suggest the latest free day on or before that date (a day with a planned or made meal isn't free; a skipped meal leaves it free). `best_before` dates are shown but never warn.

## Shared recipes

- **Publish** (author family, from the recipe editor): the recipe is copied to `public_recipes` with product names. Its sub-recipes are published along (same author), except ones the family itself linked from someone else, which point at their original. Saving a shared recipe, or picking another icon for it, republishes it (the icon is part of `public_recipes`); archiving it or switching sharing off sets `removed_at`, and so does the server admin removing it in `/admin` (logged in the author family as `recipe_unpublished` with reason `admin`).
- **Link** (another family, "Add to my recipes"): a read-only recipe in the family's own database. Names are matched like typed names (product name, then alias, else a new product); sub-recipes are linked recursively. The author's icon is kept as `linked_icon`; the family's own pick (`icon`) wins, and "Make my own copy" keeps the author's icon as their pick. A family linking its own shared recipe just gets its own recipe.
- **Sync** is lazy: page loads compare each linked recipe's `linked_version` with `updated_at` (one system query, throttled per family) and re-match what changed. A removed shared recipe turns into the family's own recipe (`recipe_unlinked`); recipes of a disabled family are left as they are.
- **Public page** `/public` and `/public/<slug>` (also `/gedeeld`, `/partage`: translated URLs, `src/lib/paths.ts`): no sign-in. The slug is the recipe name in kebab case without accents (`pasta-pesto`); on a clash the author's name is added (`lasagne-tom`), then a number (`lasagne-2`); a name of only digits becomes `recept-<n>`. `public_recipe_slugs` keeps every slug a recipe had and never gives one to another recipe, even after it is no longer shared: an old slug redirects (307) to the current one after a rename, and old `/public/<id>` links redirect (301). A slug stays as long as it still fits the name (a new author doesn't change it). Filters are query parameters: `q` (name, also sub-recipe names), `author`, `ingredient` (any product, sub-recipes included), `max` (minutes). The author family and its recipe ids are never sent to the page.

## Sync

- Server is the source of truth. Mutations go through small JSON endpoints and are broadcast to all clients via Server-Sent Events.
- Clients apply mutations optimistically. Each mutation carries a client-generated id (idempotent replays).
- Offline: mutations queue in IndexedDB and replay on reconnect. Shop actions carry the device time (`at`), so ticks replayed later keep their real order and spacing. Conflicts are rare (single household). Last write wins per field, except quantities, which are merged additively.

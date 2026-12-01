# Roadmap

Each milestone should end in a working, deployable app. Milestones map to GitHub issues/PRs; check items off as they land.

## v1 — replaces the Google Doc

### M0 · Project setup
- [x] SvelteKit (TypeScript, adapter-node), ESLint + Prettier, Vitest, Playwright (mobile viewport 390×844)
- [x] SQLite via better-sqlite3 + Drizzle; migrations; seed script (two lists, staple items)
- [x] Dutch UI strings in one module (`src/lib/i18n/nl.ts`)
- [x] Base layout: tab bar, + button, bottom-sheet component, fonts and colour tokens from SCREENS.md
- [x] Dockerfile + `docker-compose.yml` with a volume for `/data`; health endpoint
- [x] CI on GitHub Actions: lint, typecheck, unit tests

### M1 · Shared list + fuzzy add
- [x] Items, aliases, list entries, entry sources, event log
- [x] Add sheet: fuzzy search (typos + subsequence), amount parsing, comma/newline multi-add, paste a whole list
- [x] Merge into existing open entries; "Bedoel je …?" on create
- [x] Lijst screen with Wekelijks / Grote inkoop tabs
- [x] Live updates between devices (SSE); optimistic UI
- [x] Alias learning from search picks

### M2 · Recipes + check screen
- [x] Recipes CRUD with ingredient lines and *optioneel*
- [x] Add a recipe → check screen → entries with meal sources
- [x] Skip-rate learning, "Wellicht in huis" with reasons, staple seed
- [x] Regulars chips on Lijst

### M3 · Shop mode + walking order
- [x] Trips; full-screen shop mode; Wake Lock; tick/untick in place
- [x] Niet gekocht + optional reasons
- [x] Walking-order learning (EWMA, batch-trip discard, gaps, new-item group, cold-start category seed)
- [x] Offline queue for shop mode (IndexedDB, idempotent replay)

### M4 · Access + home-server deploy
- [x] Family code (was: household PIN) → session cookie (httpOnly, Secure, SameSite=Lax, ~1 year); rate limit + lockout on wrong codes
- [x] "Wie ben je?" member picker per device
- [x] PWA manifest, icons, service worker (app shell cached)
- [x] HOSTING.md: nginx + certbot example, backups (nightly SQLite `.backup`, built-in), updating
- [x] Import the current Google Doc list by pasting (paste into the add sheet)

**→ v1 release**

## Later

### M5 · Week menu
- [x] Meals per day, free-text meals, who added; visible/editable by all
- [x] Drag to reorder / move between days
- [x] ✓ Gemaakt / ✕ Niet gemaakt; week rollover with "Nog te maken"
- [x] "Al even niet gemaakt" suggestions
- [x] Pending-check dot + banner; reminder on "Start met winkelen"
- [x] Optional expiry dates (shop inline chips, long-press, from a meal); warnings + "move meal" suggestion

### M6 · Recipe import
- [x] Line parsing, unit conversion, JSON-LD when present
- [x] EN→NL ingredient dictionary; optional LLM fallback behind an env var
- [x] Bekend / Nieuw / Kies confirmation screen; aliases from confirmations

### M7 · Large screen
- [x] Responsive three-column Week view with drag from the library
- [x] Side-panel check screen
- [x] Producten opruimen: merge, rename, aliases, nudge order (phone too; from Instellingen)
- [x] Keyboard shortcuts

### M8 · Polish
- [ ] "Te duur" → suggest bulk list
- [x] Usual amounts as defaults
- [ ] Data export (JSON) and import
- [ ] Accessibility pass (screen reader labels, focus order, reduced motion)
- [x] Documentation overhaul; screenshots from a seeded demo family (`npm run screenshots`)

### M9 · Sub-recipes and shared recipes
- [x] Sub-recipes with a factor (lasagne = bolognese ×1 + bechamel ×1 + …), expanded on the check screen; loops refused
- [x] Optional recipe time (minutes)
- [x] Share a recipe with every family on the server; free-text author, family name never shown
- [x] Link a shared recipe (read-only, follows the author's changes; becomes your own if they stop sharing); *Eigen kopie maken*
- [x] Public page `/public` without sign-in, filterable on name, author, ingredient and time
- [x] Test that bulk trips leave the weekly walking order alone
- [x] Admin: remove a shared recipe from `/admin`

### M10 · Assistants (MCP)
Setup: [ASSISTANTS.md](ASSISTANTS.md); design and tool list: [MCP.md](MCP.md).
- [x] Per-agent API tokens (label, member, scope `read`/`add`/`full`), shown once, hashed, revocable; bad tokens rate-limited per IP
- [x] Instellingen → Koppelingen: create, show once, list, revoke; privacy note
- [x] `POST /mcp` (Streamable HTTP, stateless, JSON responses), token header (`api-key` or `Authorization: Bearer`) only
- [x] List tools: `get_list`, `add_items` (asks instead of creating near-duplicates), `search_products`, `get_regulars`, entry changes
- [x] Week tools: `get_week`, `suggest_meals`, `add_meal` (never adds ingredients; a person checks them), move/mark/remove, `get_expiring`, read-only `get_check`
- [x] Recipe tools: `list_recipes`, `get_recipe`, `import_recipe`, `save_recipe`
- [x] `update_recipe` (only the fields passed; ingredients replace every line when given) and `delete_recipe` (archive + stop sharing); sub-recipe lines in `save_recipe` and `update_recipe`
- [x] OAuth for claude.ai custom connectors (discovery, dynamic registration, PKCE; the approval issues an ordinary token)
- [x] MCP resources (list, week, recipes) and prompts (Wat moet ik nog kopen?, Op de lijst zetten, Plan mijn week, Vervalt er iets?)
- [x] `POST /api/add` for voice clients that don't speak MCP (token header, text in, a sentence to read out)

### M11 · Week and check follow-ups
- [x] Free-text meal → recipe: in the meal sheet, *Recept kiezen* (link an existing recipe; the meal keeps its day and who added it) and *Maak er een recept van* (new recipe pre-filled with the title, linked on save). New `link_meal_recipe` mutation + event; the ingredients then wait on *Nakijken* like any new meal
- [x] Date on any product for a meal, also free-text ones ("Pizza-avond: mozzarella tot do"): *+ Product met datum* in the meal sheet stores the expiry with `meal_id`; warnings and the move suggestion count these dates too; cleared when the meal is made/skipped; removing the meal keeps the date
- [x] *Nakijken*: all / none toggle per group (Te kopen, Wellicht in huis, Al op de lijst)
- [x] MCP tool `link_meal_recipe` (scope `full`)

### M12 · Recipe viewer and cooking
- [x] Opening a recipe shows it to read; _Bewerken_ opens the editor over it (shallow routing; back or _Bewaren_ returns)
- [x] Servings stepper that scales every amount on screen only (×½ … ×6 without a serving count)
- [x] Sub-recipes expanded in place with their scaled factor; fold one, or open it
- [x] Method split into numbered steps (`src/lib/cooking.ts`); sub-recipes' methods first; tap to mark done; tap an ingredient while gathering
- [x] Timers from durations in a step (min/uur/seconden, ranges, "een kwartier", English units); vibrate + beep when done
- [x] Cooking mode: Wake Lock, larger text, current step highlighted; progress kept in the tab (sessionStorage), never logged
- [x] _Koken_ from a meal on the week
- [x] _Op het menu zetten_ from a recipe (pick a day); _Op de lijst zetten_ is undone by going back from Nakijken
- [x] MCP `get_recipe`: sub-recipes with their ingredients, the method as `steps`, optional `servings` to scale

### M13 · Visual refresh
- [x] Headings in Gloock (Inter stays for everything else); a slim gingham band with a scalloped hem on the main screens
- [x] Dark mode ("Charcoal") following the device setting; colours only through tokens, green fills unchanged, green text lighter
- [x] _Weergave_ per device in Instellingen: Automatisch / Licht / Donker
- [x] _Taal_ per device in Instellingen: Nederlands / English / Français (`en.ts`, `fr.ts`)
- [x] Parsers read Dutch, English and French words (units, recipe headers, timers); units shown in the device's language
- [x] Week: round day badges; tap one (small + on its rim) to add a meal to that day; dashed badge on empty days; "Zichtbaar voor het gezin" removed
- [x] Recipe icons (Lucide) on a colour dot: chosen from the name by Dutch keywords (`src/lib/recipe-icons.ts`), optional pick per recipe on its page (`set_recipe_icon` mutation + event); shown on the week, recipe tiles (coloured by the icon's family) and the desk library
- [x] More recipe icons (47: noodles/rice, broccoli, beans, cheese, sweets… plus custom pasta, sauce, tomato, potato, fries, mushroom, pepper, onion), grouped in the picker; dish words win in compounds
- [x] Shared recipes (`/public/[id]`) use the same viewer as the family's recipes, with list/menu planning
- [x] Recipe tiles in two masonry columns; bottom sheets close by dragging down (no pull-to-refresh behind them)
- [x] Swipe left/right between Week, Lijst and Recepten; swipe up from the tab bar opens _Toevoegen_ (`src/lib/gestures.ts`); rows that swipe, drag handles, sideways scrolling, fields, sheets and the screen edges keep their own gestures

### M14 · Recipe structure
Optional, and written by a strong model, not derived by rules: a family member asks their assistant to structure a recipe (MCP), the server checks and stores it, the app renders it as a second variant of the method. Recipes without a structure look exactly as before; the ingredients, amounts and what goes on the list never depend on it.
- [x] Data: the format and checker (`src/lib/structure.ts`: parts, steps, ingredient refs, prep, minutes, hands-off, `after` graph, no loops, limits), `recipes.structure` + `recipe_structured` event, stale detection (fingerprint of lines + method); MCP `set_recipe_structure`, `ref`s and `structure_status` in `get_recipe`, `structure` in `list_recipes`, prompt _Recept structureren_ (one recipe or all; current ones skipped unless asked)
- [x] Viewer: _Zoals geschreven / Gestructureerd_ switch next to _Bereiding_ (one switch for the whole page; stale structure opens as written, with a note in the structured variant); setting _Bereiding gestructureerd tonen_ per device; steps by part with ingredient chips (amount on first mention) and waits; ingredients _Per onderdeel_ with prep labels; sub-recipe parts from their own structure or written method
- [x] Graph (`src/lib/schedule.ts`): one cook's plan (waits overlap, active work doesn't); _Intussen_ under a wait of 5 min or more (the first independent active step, tap to go there); estimated time ("± 2 u 28") when ≥ 75 % of steps have a duration, shown in the timeline and, when the recipe has no time, in its header (never stored); timeline of parts folded until tapped
- [x] Sharing: a current structure is published with the recipe (`public_recipes.structure`; refs follow the shared lines' order), checked again and fingerprinted for the linking family on link and sync, shown on `/public`; kept by _Eigen kopie maken_; MCP `set_recipe_structure` republishes a shared recipe
- [x] Docs, screenshots (the demo lasagne, bolognese and bechamel have a structure; `recipe-structured.png`)

### M15 · Recipe memory and inspiration
Quiet hints from the family's own history, never a feed or a score; every hint dismissable, none required. At most one hint card on the week at a time.
- [x] Recipe history on the recipe page: made ×N, last made, usual weekday (`learning/habit.ts`), next planned day; also in MCP `get_recipe`
- [x] _Volgende keer_: an optional family note (`set_recipe_note` mutation + event), shown at the top of the recipe; offered under the method and when the last step is ticked off in cooking mode; also on linked recipes, never shared
- [x] Recepten tab: sort on often picked / name / time / last made (per device; not a filter); `last_made` in MCP `list_recipes`
- [x] Leftover hint on the week (`learning/overlap.ts`): a fresh product bought for one planned meal that another recipe also uses; _Inplannen_ / _Niet nu_ (per device); shown only when there's no expiry suggestion
- [x] Better "Al even niet gemaakt" (`learning/suggest.ts`): late against the recipe's own rhythm, or made around this time of year; the reason on the chip; planned on the usual weekday when free; reasons and `usual_weekday` in MCP `suggest_meals`

## Ideas (not planned yet)

- **Kitchen device** (an `add`-scope token from M10 covers the access part): a dedicated always-on screen (old tablet/phone, e-ink, or a small display) in the kitchen that only adds items to the list. Likely a restricted session type: add-only, no member picker, maybe a simplified big-button UI.
- **Voice assistants**: the endpoint exists (`POST /api/add`, M10; setup examples in ASSISTANTS.md). What's left is ready-made setups: a Home Assistant intent ("zet melk op de lijst"), a shareable Siri Shortcut.

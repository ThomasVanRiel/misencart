# CLAUDE.md

Guidance for Claude Code working in this repository.

## What this is

A self-hosted, mobile-first shopping-list web app for one household. Recipes act as presets; the app learns walking order in the shop, what's usually in stock, regulars and synonyms from usage. **It is a shopping-list tool, not stock management.** Read these before making changes:

1. `docs/DESIGN.md`: the product in two pages
2. `docs/SCREENS.md`: screen-by-screen behaviour and visual style
3. `docs/DATA_MODEL.md`: tables, event log, learning algorithms, sync
4. `docs/MCP.md` (how the assistant integration is built) and `docs/ASSISTANTS.md` (user guide); `docs/HOSTING.md`
5. `docs/WATCH.md`: shop mode on a Wear OS watch (server API, pairing); the Kotlin app is in `wear/`, built with `wear/tools/build.sh` (not part of `npm run verify`)

When a screen changes visibly, run `npm run screenshots` (demo data from `scripts/demo/seed.ts`) and update SCREENS.md and the README.

## Product rules (don't break these)

- **Users only type names.** Never add required fields (categories, aisles, units, dates). Anything extra is optional and must have a sensible learned default.
- **Optional means optional.** Expiry dates, not-bought reasons, recipe details: never block a flow on them.
- **No stock tracking.** No inventory counts, no pantry view. Expiry dates exist only for meals this week.
- **Mobile first.** Design for 390×844 first; large screens are an enhancement. Touch targets ≥ 44 px.
- **UI language is English by default, with Dutch (Flemish usage) and French translations.** All strings live in `src/lib/i18n/en.ts` (the reference) with `nl.ts` and `fr.ts` in the same shape; code reads them through `t` from `#lib/i18n/index.ts`, which follows the device's language (cookie `misencart_lang`, else the server's `DEFAULT_LANGUAGE` env var: default `auto`, which uses `Accept-Language` and falls back to English). Add every new string to all three. Never cache a section of `t` at module level. Product and recipe names are not translated. Words the parsers read (units, pieces, recipe headers, durations) live in `src/lib/i18n/words/{nl,en,fr}.ts`; every parser reads all languages, and unit codes in the database stay as they are. Agent-facing text the person sees or hears (MCP prompts and resource titles, `/api/add` speech) follows the connection's language (`api_tokens.locale`, the creating device's language); tool descriptions are English. Code, comments, commits, docs and identifiers are English.
- **Shop mode must survive bad signal.** Queue mutations offline; never lose a tick.

## Stack (decided; propose changes in an issue first)

- SvelteKit + TypeScript (strict), `adapter-node`, one process serves UI and API
- SQLite with `better-sqlite3` and Drizzle ORM/migrations; one DB file per family at `$DATA_DIR/households/<slug>.db`, plus `$DATA_DIR/system.db`
- Server-Sent Events for live updates; optimistic client updates; IndexedDB outbox for offline
- Client-side fuzzy search (e.g. `@leeoniya/ufuzzy`) over items, recipes and aliases
- Vitest for unit tests, Playwright for e2e (mobile viewport)
- Docker image + docker-compose; runs behind the user's reverse proxy (HTTPS terminated there)

## Conventions

- Learning logic lives in `src/lib/server/learning/` as **pure functions** over events, with constants in `config.ts`. Every algorithm in DATA_MODEL.md needs unit tests, including edge cases (batch-ticked trips, cold start, layout change).
- All state changes write an event to `events` in the same transaction as the change.
- Derived values (`item_stats`) must be recomputable from events (`npm run recompute`).
- Keep components small; shared UI (sheet, tab bar, row, chip) in `src/lib/components/`.
- Accessibility: real `<button>`/`<a>`/`<input>` with labels; `aria-label` on icon-only buttons.
- Small commits, one feature (or a few related changes) each. Update the docs that describe it in the same commit.
- Run lint, typecheck and tests before committing.

## Multiple families

- One server hosts several families, each with its own SQLite file. Never use a global database: server code gets the family's db from `locals.db` (pages: `requireMember(locals)`, API: `forApi(locals)`).
- Anything that fans out or persists across requests must be scoped per family: the SSE bus (`publish(householdId, …)`), the client outbox, caches.
- The one exception to "nothing shared": recipes a family shares live in the system database (`public_recipes`, by product _name_) and are linked into other families' databases as read-only recipes (`src/lib/server/sharing/`). `/public` shows them without a session; never expose which family shared a recipe.
- `/admin` (families, invites) has its own password and cookie (`misencart_admin`, path `/admin`), independent of any family session; nothing in the family app links to it. `households.is_admin` is unused.

## Security and privacy (public repo)

- Never commit secrets, real household data, the database, or `.env`. Use `.env.example`.
- PIN is stored hashed (scrypt/argon2). Sessions: random token, only its hash in the DB; cookie `httpOnly; Secure; SameSite=Lax`. Rate-limit PIN attempts per IP and lock out after repeated failures.
- Optional LLM translation is off unless an API key/endpoint is configured; never send list data anywhere else.
- The one other way data leaves: the MCP endpoint `/mcp` (docs/MCP.md), which a family member turns on by creating an agent token. The server only answers; the agent's client fetches. Tokens work only on `/mcp`, `/api/add` and `/api/summary` (`api-key` or bearer header, never a query string) and cookie sessions don't work there. OAuth (`/oauth/*`, docs/MCP.md) only issues those same tokens, after a member approves. Agents never apply the meal check.
- A paired Wear OS watch (docs/WATCH.md, app in `wear/`) gets a token with scope `shop`, which works only on `/api/watch/list` and `/api/watch/mutations` (shop mode: tick, untick, not bought, start and end a trip). Pairing is a short code a signed-in member types under Settings → Connections; `/api/watch/pair*` are the only API paths without a session.

## Commands

- `npm run dev`: dev server (migrations + seed run on start; `DATA_DIR` defaults to `./data`)
- `npm run lint` / `npm run format`: Prettier + ESLint
- `npm run check`: svelte-check (typecheck)
- `npm run verify`: lint + typecheck + unit tests; run before every commit
- `npm test`: Vitest unit tests (`npm run test:unit` for watch mode)
- `npm run test:e2e`: Playwright at 390×844 against a production build (first time: `npx playwright install chromium`)
- `npm run db:generate`: create migrations after editing `src/lib/server/db/schema.ts` (family data, `drizzle/`) or `src/lib/server/system/schema.ts` (families and invites, `drizzle-system/`)
- `npm run db:migrate`: apply migrations to the system database and every family (the server also does this on start)
- `npm run demo` / `npm run screenshots`: demo families with history in `test-results/demo-data`; regenerate `docs/screenshots/`
- `npm run recompute`: rebuild derived data (walking order, `recipe_flat`, search aliases) from the event log
- `invalidate()` resets `page.state` in SvelteKit 3: refresh data with `refreshList()` (`src/lib/client/refresh.ts`) so open sheets stay open
- `docker compose up -d --build`: run the image; needs `ORIGIN` in `.env`

## SvelteKit 3 notes

- Kit config lives in `vite.config.ts` (no `svelte.config.js`); env vars are declared in `src/env.ts` and imported from `$app/env/private` / `$app/env/public`.
- There is no `$lib` alias: use the `#lib/*` subpath import **with the file extension** (`#lib/i18n/index.ts`, `#lib/server/db/index.ts`).
- Links and `goto()` use `href()` from `#lib/href.ts`: `resolve()` from `$app/paths` (route ids, including groups: `href('/(tabs)/week')`) in the device's language (`/recepten`, `/recettes`; table in `src/lib/paths.ts`, mapped back by `reroute` in `src/hooks.ts`). A new page gets its words in all three languages there.
- Code under `scripts/` and `src/lib/server/db/client.ts` must not import `$app/*` (runs under `tsx`/Vitest).
- npm 12 blocks install scripts unless listed in `allowScripts` in `package.json`.

# CLAUDE.md

Guidance for Claude Code working in this repository.

## What this is

A self-hosted, mobile-first shopping-list web app for one household. Recipes act as presets; the app learns walking order in the shop, what's usually in stock, regulars and synonyms from usage. **It is a shopping-list tool, not stock management.** Read these before making changes:

1. `docs/DESIGN.md`: the product in two pages
2. `docs/SCREENS.md`: screen-by-screen behaviour and visual style
3. `docs/DATA_MODEL.md`: tables, event log, learning algorithms, sync
4. `docs/ROADMAP.md`: milestones; work through them in order
5. `docs/mockups/*.dc.html`: reference markup for each screen (look, copy, spacing). Not runnable on their own; don't import them, rebuild the screens as Svelte components.

## Product rules (don't break these)

- **Users only type names.** Never add required fields (categories, aisles, units, dates). Anything extra is optional and must have a sensible learned default.
- **Optional means optional.** Expiry dates, not-bought reasons, recipe details: never block a flow on them.
- **No stock tracking.** No inventory counts, no pantry view. Expiry dates exist only for meals this week.
- **Mobile first.** Design for 390×844 first; large screens are an enhancement. Touch targets ≥ 44 px.
- **UI language is Dutch (Flemish usage)**; all strings live in `src/lib/i18n/nl.ts`. Code, comments, commits, docs and identifiers are English.
- **Shop mode must survive bad signal.** Queue mutations offline; never lose a tick.

## Stack (decided; propose changes in an issue first)

- SvelteKit + TypeScript (strict), `adapter-node`, one process serves UI and API
- SQLite with `better-sqlite3` and Drizzle ORM/migrations; DB file at `$DATA_DIR/misencart.db`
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
- Small PRs, one roadmap item (or a few related ones) each. Update the roadmap checkboxes in the same PR.
- Run lint, typecheck and tests before committing.

## Security and privacy (public repo)

- Never commit secrets, real household data, the database, or `.env`. Use `.env.example`.
- PIN is stored hashed (scrypt/argon2). Sessions: random token, only its hash in the DB; cookie `httpOnly; Secure; SameSite=Lax`. Rate-limit PIN attempts per IP and lock out after repeated failures.
- Optional LLM translation (M6) is off unless an API key/endpoint is configured; never send list data anywhere else.

## Commands

To be filled in during M0 (`npm run dev`, `npm test`, `npm run test:e2e`, `npm run db:migrate`, `npm run recompute`, `docker compose up`).

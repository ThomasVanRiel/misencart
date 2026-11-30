# MCP server

Status: **built** (ROADMAP M10): tools, resources, prompts, OAuth for claude.ai, and `POST /api/add` for voice clients. This started as the
plan; the sections below describe what exists, and "Decisions while building" lists where it
differs from the original plan.

## Why

Let an assistant (Claude Code, Claude Desktop, a voice assistant, Home Assistant, a script)
read and change a family's list, week and recipes, through the
[Model Context Protocol](https://modelcontextprotocol.io). Typical uses:

- "Zet melk, 2 uien en koffie op de lijst."
- "Wat staat er nog op de wekelijkse lijst?"
- "Woensdag eten we lasagne." / "Plan deze week vier avondmaaltijden die we al even niet
  gemaakt hebben." (meals only; a person checks the ingredients, see below)
- "Importeer dit recept: <url or pasted text>."
- "Vervalt er iets? Moet er een maaltijd verschuiven?"

This also covers the "Voice assistants" and part of the "Kitchen device" ideas in `ROADMAP.md`:
both need a token-authenticated, non-cookie way in, which this adds.

## Principles

- **A thin wrapper.** Every tool calls the existing server functions (`applyMutation`,
  `getListView`, `getWeekView`, `addMeal`, `importRecipe`, …). No new business logic in the
  MCP layer. Anything a tool needs that isn't a function yet gets extracted from the route or
  form action first, so the UI and MCP share it.
- **Same product rules.** Tools take names, not categories or aisles. Optional fields stay
  optional. Item names are Dutch, just as if typed in the add sheet; tool descriptions are English.
- **A person checks meal ingredients.** Agents don't know what's in the cupboard. Adding a meal
  through MCP never puts its ingredients on the list; the meal stays pending check, and the
  existing pending-check dot, banner and "Start met winkelen" reminder ask someone in the house to
  go through the check screen. There is no MCP tool that applies a check.
- **Events, idempotency, live updates.** Writes go through the same functions, so events are
  logged in the same transaction. Every write tool calls `publish(householdId, …)` afterwards,
  like `src/routes/api/mutations/+server.ts` does, so phones update live. Mutations carry a
  generated id, so a client that retries doesn't double-add.
- **Per family, always.** The token identifies the family; the db comes from `dbFor(household)`.
  Never a global db, never cross-family data.
- **Off by default.** A family has no MCP access until a member creates a token. Creating
  the first one shows a short privacy note (see below).

## Access tokens

Family members create **labelled API tokens, one per agent** ("Claude op laptop Thomas",
"Home Assistant", "Keukentablet") in **Instellingen → Koppelingen**.

Table `api_tokens` in the family DB (`src/lib/server/db/schema.ts`, new migration):

| column | notes |
|---|---|
| `id` | pk |
| `label` | free text, required in the form (it's the only thing typed) |
| `member_id` | who the agent acts as; defaults to the member creating it; events show this member |
| `scope` | `read` \| `add` \| `full` (default `full`; `add` = read the list, add items and add meals, for voice and kitchen devices) |
| `token_hash` | sha256 of the token, unique; the token is shown **once** at creation |
| `created_at`, `last_used_at` | `last_used_at` touched at most daily, like sessions |
| `revoked_at` | revoke = set this; keep the row for the audit trail |

- Token format: `mc_<familyId>_<random 32 bytes base64url>`, so the hook finds the family db
  without scanning every family (same idea as the `<family>.<token>` session cookie).
- Auth: header `api-key: <token>` (Claude Code reserves `Authorization` for its own
  sign-in) or `Authorization: Bearer <token>`. Never in a query string (it would end up in
  nginx logs).
- Wrong or revoked tokens count against a per-IP limiter (reuse `PinLimiter` with its own
  instance), so tokens can't be brute-forced.
- Events: add `api_token_created` / `api_token_revoked` to `EVENT_TYPES`. Optionally store
  `tokenId` in the payload of events written through MCP, so "via Home Assistant" can be shown
  later.
- The settings UI lists tokens with label, member, scope, last used, and a revoke button.
  Revoking takes effect on the next request.
- Disabling a family in `/admin` also stops its tokens (the hook already rejects disabled
  households).

## Transport and wiring

- **Endpoint** `POST /mcp` (plus `GET`/`DELETE` as the spec requires), served by the same
  SvelteKit process. Use `@modelcontextprotocol/sdk` with the **Streamable HTTP** transport in
  **stateless mode** (a fresh server and transport per request, no session id). There is no
  server-side MCP session to scope per family, and a restart loses nothing.
  Prefer the SDK's web-standard (`Request` → `Response`) transport if the installed version has
  it; otherwise adapt the Node one. Check the SDK version when starting.
- **Hook**: in `src/hooks.server.ts`, for `/mcp` read the bearer token, resolve the household
  and the `api_tokens` row, and set `locals.apiToken` + `locals.household` + `locals.db`. Cookie
  sessions are **not** accepted on `/mcp`, and tokens are **not** accepted elsewhere (keeps
  CSRF and scope reasoning simple). Add a `forMcp(locals)` helper next to `forApi`.
- **Code layout**:
  - `src/lib/server/mcp/server.ts`: builds the `McpServer` for one request
    `{ db, householdId, actor, scope }`
  - `src/lib/server/mcp/tools/*.ts`: one file per area (list, week, recipes, products)
  - `src/lib/server/auth/tokens.ts`: create, verify, revoke, list (+ spec)
  - `src/routes/mcp/+server.ts`: transport glue only
- **Dependency**: `@modelcontextprotocol/sdk` (+ `zod`, which it uses for tool schemas). Check
  `allowScripts` after install (npm 12).
- **nginx**: no changes expected for stateless POST. If streaming responses are used, make sure
  `proxy_buffering off` applies to `/mcp` as it does to `/api/stream`; document it in
  `HOSTING.md`.

## Tools

Scope column: **r** = `read`, **a** = `add`, **f** = `full`. A token sees only the tools its
scope allows (don't even list the others).

### List

| tool | scope | backed by | notes |
|---|---|---|---|
| `get_list` | r a f | `getListView` | per list (Wekelijks / Grote inkoop): open entries with amount, who/what added it (meal sources), not-bought + reason |
| `add_items` | a f | `applyMutation({type:'add'})` per line | free text, comma/newline separated, amounts parsed as in the add sheet; returns what was matched vs. created and any "Bedoel je …?" candidates instead of silently creating near-duplicates |
| `search_products` | r a f | `getCatalog` + aliases + the add sheet's fuzzy search | lets the agent pick the existing product |
| `get_regulars` | r a f | `getRegulars` | "usually bought, not on the list" |
| `remove_entry` / `set_amount` | f | existing mutations | |
| `tick` / `untick` / `not_bought` | f | existing mutations | for "I already bought eggs"; shop mode stays the main way |

### Week

| tool | scope | backed by |
|---|---|---|
| `get_week` | r f | `getWeekView` (meals per day, made / not made, expiry warnings) |
| `suggest_meals` | r f | `suggestions` ("Al even niet gemaakt") |
| `add_meal` | a f | `addMeal` (recipe id or free text, date); the meal stays pending check, nothing is added to the list |
| `move_meal` / `mark_meal` / `remove_meal` | f | `moveMeal` / `markMeal` / `removeMeal` |
| `get_expiring` | r f | `activeExpiries` + `suggestMove` |

### Check (meals → list)

| tool | scope | backed by |
|---|---|---|
| `get_check` | r f | `getCheckView`, read-only: which meals still need checking and what's likely needed, so an agent can answer "moet er nog iets nagekeken worden?" |

Deliberately **no** `apply_check`. Agents can't know what's in the cupboard, so only a person
moves meal ingredients onto the list, in the check screen. Agents also must not work around this
by adding a recipe's ingredients with `add_items`; say so in the `add_meal` and `add_items` tool
descriptions ("adding a meal does not add its ingredients; someone checks them in the app").
`add_items` stays for things the person names explicitly.

### Recipes

| tool | scope | backed by |
|---|---|---|
| `list_recipes` | r f | `listRecipes` |
| `get_recipe` | r f | `getRecipe` |
| `import_recipe` | f | `importRecipe` (text; URL fetch if/when the app supports it) → returns the Bekend / Nieuw / Kies view; **does not save** |
| `save_recipe` | f | `saveRecipe` with the confirmed lines; confirmations teach aliases as in the UI |

### Resources

Read-only documents a person can attach in clients that support it. Each is the matching read
tool's result (`src/lib/server/mcp/resources.ts`), offered only when the scope has that tool.

| uri | same as | scope |
|---|---|---|
| `misencart://list/weekly`, `misencart://list/bulk` | `get_list` | r a f |
| `misencart://week/current` | `get_week` | r f |
| `misencart://recipes` | `list_recipes` | r f |
| `misencart://recipes/{recipe_id}` (template; listed per recipe) | `get_recipe` | r f |

### Prompts

Ready-made requests in Dutch (titles and texts in `nl.ts`, `mcpPrompts`), offered only when the
scope has every tool they mention (`src/lib/server/mcp/prompts.ts`):

| prompt | title | arguments | tools | scopes |
|---|---|---|---|---|
| `what_to_buy` | Wat moet ik nog kopen? | | `get_list`, `get_regulars` | r a f |
| `add_to_list` | Op de lijst zetten | `items` | `add_items` | a f |
| `plan_week` | Plan mijn week | `meals`, `notes` (optional) | `get_week`, `suggest_meals`, `get_expiring`, `add_meal` | f |
| `check_expiring` | Vervalt er iets? | | `get_expiring`, `get_week` | r f |

`plan_week` asks the assistant to propose first and plan only after the person agrees, and
repeats that ingredients are checked in the app.

## Privacy

`CLAUDE.md` says list data is never sent anywhere except the opt-in translation LLM. The MCP
server sends nothing by itself; the *client* fetches it. But connecting a hosted assistant does
mean the family's list leaves the server. So:

- Off until someone creates a token (no global switch needed).
- The "Koppelingen" screen explains, in Dutch, in the tone of the invite page's
  "Eerlijk is eerlijk" note: what an agent can see and change, that the data goes to whichever
  assistant you connect, and how to revoke.
- Update `CLAUDE.md` ("Security and privacy") and `DESIGN.md` to name the MCP endpoint as the
  second, member-initiated exception.

## Client setup

1. In the app: **Instellingen → Koppelingen**, give the connection a name ("Claude op de
   laptop"), choose who it acts as and what it may do, and tap **Koppeling maken**. Copy the key
   (`mc_…`) right away: it is shown once.
2. Connect the client.

**Claude Code** (the Koppelingen screen shows this line with your key filled in):

```sh
claude mcp add --transport http misencart https://boodschappen.example.com/mcp \
  --header "api-key: mc_1_…"
```

**Other clients** that take a JSON config with remote HTTP servers (for example a project's
`.mcp.json` for Claude Code):

```json
{
  "mcpServers": {
    "misencart": {
      "type": "http",
      "url": "https://boodschappen.example.com/mcp",
      "headers": { "api-key": "mc_1_…" }
    }
  }
}
```

Clients that only speak stdio (such as Claude Desktop's config file) can use a bridge like
`mcp-remote`: command `npx`, args `["mcp-remote", "https://…/mcp", "--header",
"api-key: mc_1_…"]`. Clients that only offer a bearer token
field can use `Authorization: Bearer mc_1_…` instead.

**Try it**: "Zet melk en 2 uien op de lijst", "Wat staat er nog op de wekelijkse lijst?",
"Woensdag eten we lasagne", "Moet er nog iets nagekeken worden?".

To disconnect, tap **Intrekken** next to the connection; the next request from that agent fails.

## Voice and shortcuts: `POST /api/add`

For clients that don't speak MCP (Home Assistant, Siri Shortcuts, Google routines via a
webhook, a script). Same tokens (scope `add` or `full`), same headers; cookies don't work here
and a token doesn't work on other `/api/` routes. Code: `src/lib/server/mcp/voice.ts`.

- Body: JSON `{ "text": "melk, 2 uien", "list": "weekly" | "bulk", "request_id": "…" }`
  (`list` and `request_id` optional), a form with the same fields, or plain text.
- It adds like `add_items`, but never asks back, because a voice assistant can't answer
  "Bedoel je …?": a name that is the same word as a product, give or take a plural
  ("tomaat" → *Tomaten*), goes to that product; anything else that isn't an exact name or alias
  becomes a new product. Duplicates show up in *Producten opruimen*.
- Answer: `{ list, added: [{ input, product, new_product, amount_on_list }], failed: [...],
  speech }`, where `speech` is one Dutch sentence to read out ("Melk en Uien op de lijst gezet.").
- 400 for no text or an unknown list, 401 for a bad token, 403 for a `read` token.

Home Assistant (`configuration.yaml`; the key in `secrets.yaml`):

```yaml
rest_command:
  boodschappen:
    url: https://boodschappen.example.com/api/add
    method: POST
    headers:
      api-key: !secret misencart_key
    content_type: application/json
    payload: '{"text": "{{ items }}"}'
```

Siri Shortcuts: *Dicteer tekst* → *Haal inhoud op van URL* (method POST, header `api-key`,
JSON body with `text` = the dictated text) → *Toon* or *Lees voor* the `speech` field.

**claude.ai (web, and the apps that share its connectors)**: Settings → Connectors → *Add
custom connector*, URL `https://boodschappen.example.com/mcp`, nothing else. claude.ai opens
the app's approval page (sign in first if this browser isn't); see OAuth below.

## OAuth

For clients that connect through a browser sign-in instead of a pasted key. The app is its own
authorization server; code in `src/lib/server/auth/oauth.ts` (+ spec), routes under
`src/routes/oauth/`, discovery documents served from the hook.

1. `/mcp` answers 401 with `WWW-Authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource/mcp"`.
2. The client reads that and `/.well-known/oauth-authorization-server` (RFC 9728, RFC 8414).
3. It registers itself at `POST /oauth/register` (RFC 7591; no sign-in, rate-limited per IP).
   Clients live in the system database (`oauth_clients`); ones that never get a token are
   pruned after a day. Redirect URIs: https, or http to localhost only.
4. It sends the person to `/oauth/authorize` (authorization code, **PKCE S256 required**,
   `resource` if given must be this `/mcp`). Not signed in → the login, then back here (a
   10-minute `misencart_next` cookie). The page shows the same choices as Koppelingen: a name
   (default: the client's name), who it acts as, what it may do (default: what the client
   asked for), the "Eerlijk is eerlijk" note, and where they'll be sent back to. *Toestaan*
   / *Weigeren*. An unknown client or redirect URI is shown as an error, never redirected to.
   The page can't be framed.
5. `POST /oauth/token` exchanges the code (single use, 10 minutes, in memory) for an
   **ordinary API token**, created in the approving family, listed and revocable under
   Koppelingen. No expiry and no refresh token, the same as a key made by hand.

The token endpoint is called server to server, without an `Origin` header. SvelteKit's own
CSRF check rejects that, so it is switched off (`csrf.trustedOrigins: ['*']`) and done in the
hook instead (`src/lib/server/csrf.ts`), with only `/oauth/token` exempt.

## Decisions while building

- **Token header**: Claude Code refuses an `Authorization` header in a server config
  ("reserved when sign-in is enabled"), so `/mcp` also reads `api-key`.
- **Milestone M10**, not M9 (sub-recipes took M9).
- **Screen**: `/connections`, linked from Instellingen as *Koppelingen*. The token is shown once in
  the form result; reloading the page hides it.
- **No streaming**: the transport runs with JSON responses (`enableJsonResponse`), so `/mcp`
  needs no nginx changes. `GET` and `DELETE /mcp` answer 405 (no server-initiated streams or
  sessions in stateless mode), as the spec allows.
- **`add_items` only auto-matches exact names and aliases.** Typo-level and plural matches
  ("tomaat" for *Tomaten*, "peer" for *Peper*) come back as `needs_choice` with candidates
  instead of being added. An agent's text is usually spelled right, so a near match is more
  often a different product than a typo. `create_new: true` creates the name anyway. Without
  an amount, the usual amount is used, as in the add sheet. Search picks are not recorded, so
  agents don't teach aliases.
- **Idempotency**: write tools that add (`add_items`, `add_meal`) take an optional `request_id`.
  The mutation id is derived from the token and that id, so a retried call returns the stored
  result instead of adding twice. Without it, every call gets a fresh id.
- **`add_meal` with a title** that is exactly a recipe's name links the recipe, so "Woensdag
  eten we lasagne" works with an `add` token, which can't list recipes. A title that only
  resembles recipes ("lasagne" for *Lasagne bolognese*) is not planned: the candidates come
  back with their `recipe_id`, and `free_text: true` plans it without a recipe. Without this, an
  agent silently planned a free-text meal, which has no ingredients and so never shows
  *Nakijken*.
- **`save_recipe` only creates new recipes** (no editing, no sub-recipes). Ingredients are a
  `product_id` or a name; `source` + `english` from `import_recipe` teach aliases as in the app.
- **`tokenId`**: events written through MCP carry `payload.tokenId`, for a future "via Home
  Assistant".
- The server sends short **instructions** to clients: keep names Dutch, only add what the
  user names, never a meal's ingredients.

## Tests

- Unit (Vitest): `tokens.spec.ts` (create shows token once, hash only stored, revoke, wrong
  family prefix, scope check, `last_used_at` throttling); limiter on bad tokens.
- Tool tests: call each tool handler with an in-memory family db (like the existing specs) and
  assert the state change, the event, and that `publish` was called. One test per scope that a
  disallowed tool is neither listed nor callable.
- Integration: start the MCP server in-process with the SDK client and round-trip
  `tools/list` + `add_items` + `get_list`.
- Two-family test: a token for family A can never read or write family B.
- e2e (Playwright): create a token in Instellingen, see it once, revoke it.

## Checklist

1. [x] `api_tokens` table + migration, `tokens.ts` + spec, events, limiter
2. [x] Instellingen → Koppelingen: create (label, member, scope), show once, list, revoke; nl.ts
       strings; privacy note
3. [x] Hook + `forMcp` + `/mcp` route with the SDK, stateless; integration test
4. [x] List tools + `search_products`, `get_regulars`
5. [x] Week + expiry tools (no extraction needed: the week already used mutations)
6. [x] `get_check` (read-only); test that `add_meal` via MCP leaves the list unchanged and the
       meal pending check
7. [x] Recipe tools (`list`, `get`, `import`, `save`)
8. [x] Docs: client setup, HOSTING.md note, CLAUDE.md/DESIGN.md privacy wording, ROADMAP
9. [x] OAuth for claude.ai custom connectors
10. [x] Resources and prompts; `POST /api/add` for voice clients that don't speak MCP

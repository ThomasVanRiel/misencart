# MCP server

How the assistant integration is built. To connect an assistant, see [ASSISTANTS.md](ASSISTANTS.md).

Three ways in, all with the same per-family API tokens:

- `POST /mcp`: a [Model Context Protocol](https://modelcontextprotocol.io) server with tools, resources and prompts;
- OAuth (`/oauth/*`) so clients like claude.ai can get a token through a browser approval instead of a pasted key;
- `POST /api/add`: one request that adds text to the list, for voice clients that don't speak MCP.
- `GET /api/summary`: a few counts for a dashboard (Homepage, a Home Assistant sensor).

## Principles

- **A thin wrapper.** Every tool calls the server functions the UI uses (`applyMutation`, `getListView`, `getWeekView`, `addMeal`, `importRecipe`, …). No business logic lives in the MCP layer.
- **Same product rules.** Tools take names, not categories or aisles; optional fields stay optional. Product names are in the family's language, as typed in the add sheet; tool descriptions are English.
- **A person checks meal ingredients.** Agents don't know what's in the cupboard. Adding a meal through MCP never puts its ingredients on the list; the meal stays pending check, and the usual pending-check dot, banner and "Start shopping" reminder ask someone in the house to go through the check screen. There is no tool that applies a check, and the tool descriptions and server instructions tell agents not to work around it with `add_items`.
- **Events, idempotency, live updates.** Writes go through the same functions, so events are logged in the same transaction. Every write tool calls `publish(householdId, …)`, so phones update live.
- **Per family, always.** The token identifies the family; the db comes from `dbFor(household)`. Never a global db, never cross-family data.
- **Off by default.** A family has no assistant access until a member creates a token or approves an OAuth client. The Connections screen and the approval page explain, in the tone of "To be honest", that what an assistant reads goes to whoever runs it.

## Access tokens

Table `api_tokens` in the family database:

| column | notes |
|---|---|
| `id` | pk |
| `label` | free text ("Claude on the laptop", "Home Assistant") |
| `member_id` | who the agent acts as; events show this member |
| `scope` | `read` \| `add` \| `full` (`add` = read the list, add items and meals: for voice and kitchen devices) |
| `token_hash` | SHA-256 of the token; the token itself is shown once |
| `created_at`, `last_used_at` | `last_used_at` touched at most daily, like sessions |
| `revoked_at` | revoking sets this; the row stays for the audit trail |

- Format: `mc_<familyId>_<32 random bytes, base64url>`, so the hook finds the family database without scanning every family (like the `<family>.<token>` session cookie).
- Header `api-key: <token>` or `Authorization: Bearer <token>`. `api-key` exists because Claude Code refuses an `Authorization` header in a server config. Never a query string (it would end up in proxy logs).
- Tokens work only on `/mcp`, `/api/add` and `/api/summary` (`TOKEN_PATHS` in `src/hooks.server.ts`); cookie sessions don't work there. That keeps CSRF and scope reasoning simple.
- Wrong or revoked tokens count against a per-IP limiter (a `PinLimiter` instance).
- Events `api_token_created` / `api_token_revoked`; events written with a token carry `payload.tokenId`, for a future "via Home Assistant".
- Disabling a family in `/admin` stops its tokens (the hook rejects disabled families).
- Code: `src/lib/server/auth/tokens.ts`; screen: `/connections` (Settings → Connections).

## Transport and code

- `POST /mcp`, served by the same SvelteKit process, with `@modelcontextprotocol/sdk`'s Streamable HTTP transport in **stateless mode** (a fresh server and transport per request, no session id) and **JSON responses** (`enableJsonResponse`), so no streaming and no proxy changes. `GET` and `DELETE /mcp` answer 405, as the spec allows without sessions.
- The hook resolves the token and sets `locals.apiToken`, `locals.household` and `locals.db`; routes use `forMcp(locals)`.
- `src/lib/server/mcp/server.ts` builds the `McpServer` for one request (`{ db, householdId, actor, scope }`); `tools/*.ts` has one file per area; `resources.ts`, `prompts.ts`, `voice.ts` (`/api/add`), `summary.ts` (`/api/summary`); `src/routes/mcp/+server.ts` is transport glue only.
- The server sends short **instructions** to clients: keep names in the family's language, only add what the user names, never a meal's ingredients.

## Tools

Scope: **r** = `read`, **a** = `add`, **f** = `full`. A token sees only the tools its scope allows; the others aren't listed.

### List

| tool | scope | backed by | notes |
|---|---|---|---|
| `get_list` | r a f | `getListView` | per list (Weekly / Big shop): open entries, amounts, who/which meal, not-bought reasons, category |
| `add_items` | a f | `applyMutation({type:'add'})` per line | free text, comma/newline separated, amounts parsed as in the add sheet |
| `search_products` | r a f | catalog + aliases + the add sheet's fuzzy search | lets the agent pick an existing product |
| `get_regulars` | r a f | `getRegulars` | usually bought, not on the list |
| `remove_entry`, `set_amount` | f | mutations | |
| `tick`, `untick`, `not_bought` | f | mutations | "I already bought eggs"; shop mode stays the main way |

`add_items` only matches exact names and aliases automatically. Typo-level and plural matches ("tomato" for _Tomatoes_, "peer" for _Peper_) come back as `needs_choice` with candidates: an agent's text is usually spelled right, so a near match is more often a different product. `create_new: true` creates the name anyway. Without an amount the entry gets none. Agents' picks are not recorded as search picks, so they don't teach aliases.

### Categories

| tool | scope | backed by | notes |
|---|---|---|---|
| `get_categories` | r a f | `listCategories`, `itemCategories` | the family's categories with product counts; products (`scope`: on the lists, default, or `all`) with `category` and `set_by`: `family`, `assistant`, `name` (guessed) or null |
| `set_categories` | f | `setItemCategory(…, 'agent')` in one transaction | `assign` [{product, category\|null}] by exact name or alias; `new_categories` are created first (an unknown category is an error, so a typo doesn't make one); `override_family` |
| `edit_categories` | f | `rename_category`, `remove_category` mutations | `rename` [{category, to}], `remove` [names]; `request_id` |

A family member's pick is never changed silently: `set_categories` returns those products under `family_choices` (with who picked and what the agent suggested) and leaves them. The tool description tells the agent to ask, and to call again with `override_family: true` only for what a member confirmed in the conversation; the pick is then stored as the family's (`source = user`), so later assistant runs leave it alone too. Assistant picks are logged as `item_category_set` with the token id, like every other agent change.

### Week and expiry

| tool | scope | backed by |
|---|---|---|
| `get_week` | r f | `getWeekView` (meals and the note per day, made / not made, expiry warnings) |
| `suggest_meals` | r f | `suggestions` ("Not made in a while") with `reason` (season / rhythm / weeks) and `usual_weekday`, plus the `leftover` hint |
| `add_meal` | a f | `addMeal` (recipe or free text, date); stays pending check, adds nothing to the list |
| `move_meal`, `mark_meal`, `remove_meal` | f | `moveMeal`, `markMeal`, `removeMeal` |
| `link_meal_recipe` | f | `linkMealRecipe`: a recipe (id, or name with candidates as in `add_meal`) for a free-text meal; it then waits for checking |
| `set_family_note` | f | `setFamilyNote`: the family's free note on the week menu (markdown subset), returned by `get_week` as `family_note`; replaces the whole text, empty clears it |
| `set_day_note` | f | `setDayNote`: the note on a day ("Grandma visits"); replaces the one there, empty clears it |
| `get_expiring` | r f | `activeExpiries` + `suggestMove` |
| `get_check` | r f | `getCheckView`, read-only: which meals still need checking |

`add_meal` with a title that is exactly a recipe's name links the recipe, so "We're having lasagne on Wednesday" works with an `add` token, which can't list recipes. A title that only resembles recipes returns the candidates with their `recipe_id`; `free_text: true` plans it without a recipe. (Otherwise an agent silently planned a free-text meal, which has no ingredients and never shows _Check ingredients_.)

### Recipes

| tool | scope | backed by |
|---|---|---|
| `list_recipes` | r f | `listRecipes` |
| `get_recipe` | r f | `getCookRecipe` (sub-recipes expanded with their ingredients) + `stepSections` (the method as steps, as the viewer shows it); optional `servings` scales every amount, the recipe is not changed; `history` (times made, last made, usual weekday, next planned) and the family's `note_next_time` |
| `import_recipe` | f | `importRecipe` (pasted text) → the Bekend / Nieuw / Kies view; **does not save** |
| `save_recipe` | f | `saveRecipe`: a new recipe; lines are a `product_id`, a name, or a `sub_recipe_id` with a `multiplier`, and `source` + `english` from `import_recipe` teach aliases as in the app |
| `update_recipe` | f | `saveRecipe` on an existing recipe: only the fields passed change (`null` clears servings, minutes or instructions); `ingredients`, when given, replaces every line, otherwise the lines stay. Refused on linked recipes; republishes a shared one; reports `structure_status` (stale after a change to lines or method) |
| `delete_recipe` | f | `archiveRecipe` + `unpublishRecipe`, like _Delete recipe_: history stays, recipes using it as a sub-recipe keep working (`still_used_in`); on a linked recipe it only leaves this family's recipes |
| `set_recipe_structure` | f | `setRecipeStructure`: parts and steps referring to the recipe's lines by `ref` ("L1" from `get_recipe`), checked by `validateStructure` (`src/lib/structure.ts`); `null` removes it; refused on linked recipes. Never touches ingredients or the list. Reports `steps_without_minutes` and `timeline` (whether the app can show the timeline: `ESTIMATE_MIN_KNOWN` in `src/lib/schedule.ts`), so the assistant fills in missing durations |

### Idempotency

Tools that add (`add_items`, `add_meal`) take an optional `request_id`. The mutation id is derived from the token and that id, so a retried call returns the stored result instead of adding twice.

### Resources

Read-only documents a person can attach in clients that support it; each is the matching read tool's result, offered only when the scope has that tool.

| uri | same as | scope |
|---|---|---|
| `misencart://list/weekly`, `misencart://list/bulk` | `get_list` | r a f |
| `misencart://week/current` | `get_week` | r f |
| `misencart://recipes` | `list_recipes` | r f |
| `misencart://recipes/{recipe_id}` (template, listed per recipe) | `get_recipe` | r f |

### Prompts

Ready-made requests in the connection's language (`api_tokens.locale`, the language of the device that created the token or approved the OAuth request; strings in `mcpPrompts` in the i18n files), offered only when the scope has every tool they use:

| prompt | title | arguments | tools | scopes |
|---|---|---|---|---|
| `what_to_buy` | What do I still need to buy? | | `get_list`, `get_regulars` | r a f |
| `add_to_list` | Put on the list | `items` | `add_items` | a f |
| `plan_week` | Plan my week | `meals`, `notes` (optional) | `get_week`, `suggest_meals`, `get_expiring`, `add_meal` | f |
| `cook` | Cook along | `recipe`, `servings` (optional) | `list_recipes`, `get_recipe` | r f |
| `check_expiring` | Is anything expiring? | | `get_expiring`, `get_week` | r f |
| `structure_recipe` | Structure a recipe | `recipe` (a name or "all"), `redo` (optional) | `list_recipes`, `get_recipe`, `set_recipe_structure` | f |
| `categorize` | Sort products into categories | `scope` ("list", default, or "all") | `get_categories`, `set_categories` | f |

`plan_week` asks the assistant to propose first and plan only after the person agrees. `cook` is written for voice: short spoken answers, one step at a time with its amounts, waits started first with what to do meanwhile (from the structure), a timer only for waiting steps, and nothing changed.

## `POST /api/add`

The request and answer are documented in [ASSISTANTS.md](ASSISTANTS.md#voice-and-shortcuts-post-apiadd). It adds like `add_items` but never asks back, because a voice assistant can't answer "Did you mean …?": a name that is the same word as a product give or take a plural goes to that product, anything else unknown becomes a new product. Scope `add` or `full`. Code: `src/lib/server/mcp/voice.ts`.

## `GET /api/summary`

The fields are documented in [ASSISTANTS.md](ASSISTANTS.md#dashboards-get-apisummary). Flat JSON, one value per dashboard tile, any scope, read-only (`cache-control: no-store`). Plain queries instead of `getWeekView`/`getListView`, so a dashboard polling every minute stays cheap and doesn't close stale trips. Code: `src/lib/server/mcp/summary.ts`.

## OAuth

For clients that connect through a browser approval instead of a pasted key. The app is its own authorization server; code in `src/lib/server/auth/oauth.ts`, routes under `src/routes/oauth/`, discovery documents served from the hook.

1. `/mcp` answers 401 with `WWW-Authenticate: Bearer resource_metadata=".../.well-known/oauth-protected-resource/mcp"`.
2. The client reads that and `/.well-known/oauth-authorization-server` (RFC 9728, RFC 8414).
3. It registers at `POST /oauth/register` (RFC 7591; no sign-in, rate-limited per IP). Clients live in the system database (`oauth_clients`); ones that never get a token are pruned after a day. Redirect URIs: https, or http to localhost only.
4. It sends the person to `/oauth/authorize` (authorization code, **PKCE S256 required**, `resource` if given must be this `/mcp`). Not signed in → the login, then back (a 10-minute `misencart_next` cookie). The page shows the same choices as Connections: a name (default: the client's name), who it acts as, what it may do (default: what the client asked for), the "To be honest" note and where they'll be sent back to. _Allow_ / _Deny_. The token gets the language of the device that approves. An unknown client or redirect URI is shown as an error, never redirected to. The page can't be framed.
5. `POST /oauth/token` exchanges the code (single use, 10 minutes, in memory) for an **ordinary API token** in the approving family, listed and revocable under Connections. No expiry and no refresh token, the same as a key made by hand.

The token endpoint is called server to server, without an `Origin` header. SvelteKit's own CSRF check would reject that, so it is switched off (`csrf.trustedOrigins: ['*']`) and done in the hook instead (`src/lib/server/csrf.ts`), with only `/oauth/token` exempt.

## Tests

- Unit: `tokens.spec.ts` (shown once, only the hash stored, revoke, scope, `last_used_at` throttling, a family's token never reaching another family), the bad-token limiter, `oauth.spec.ts`.
- `mcp.spec.ts`: each tool against an in-memory family database (state change, event, `publish`), per scope that a disallowed tool is neither listed nor callable, an in-process SDK client round trip, `add_meal` leaving the list unchanged, resources, prompts, `/api/add` and `/api/summary`.
- e2e: create a connection, see the key once, revoke it (`connections.e2e.ts`); the OAuth approval flow (`oauth.e2e.ts`).

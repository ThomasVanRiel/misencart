# Assistants

Connect an assistant to your family's list, week menu and recipes: an AI assistant that speaks MCP (Claude, ChatGPT or any other MCP client), Home Assistant, a Siri Shortcut, a dashboard or your own script. Assistants that speak [MCP](https://modelcontextprotocol.io) use `/mcp`; everything else can add to the list with one HTTP request to `/api/add`, and a dashboard such as [Homepage](https://gethomepage.dev) can show a few numbers from `/api/summary`.

Things to try:

- "Put milk, 2 onions and coffee on the list."
- "What's still on the weekly list?"
- "We're having lasagne on Wednesday." / "Plan four dinners we haven't had in a while."
- "Grandma visits on Friday, put that on the week."
- "Add to the family note that someone still needs to pick Thursday's meal."
- "Import this recipe: …" (pasted text)
- "How do I make the lasagne for 9 people? Give me the steps."
- "Is anything about to expire? Should a meal move?"
- "Sort all our products into categories."

Ask in any language; the assistant keeps product names in the family's language.

How it's built (tools, scopes, OAuth): [MCP.md](MCP.md).

## What an assistant can and can't do

- It acts as **one family member**, chosen when you connect it; what it adds shows "By Alice" like anything else, live on every phone.
- It only puts on the list **what you name**. Planning a meal never adds the meal's ingredients: the meal waits on _Week_ with "to check", like a meal someone planned in the app, until someone in the house goes through the check screen. Only you know what's in the cupboard.
- When a name is close to an existing product, it asks ("Tomato or Tomatoes?") instead of creating a near-duplicate.
- With a full-access key it can also **save, change and remove recipes** ("set the lasagne's oven time to 45 minutes", "delete the old pancake recipes"), after showing you what it will do. Removing works like _Delete recipe_ in the app: meals already made keep their history. Recipes another family shares stay read-only.
- It can't sign in to the app, see other families, or reach anything except `/mcp`, `/api/add` and `/api/summary`.
- It can **cook along** with you, by voice if your assistant has it: "Cook along with me: puttanesca for 2", or the prompt _Cook along_. One step at a time with the amounts; say "next", "repeat" or "back". With a structured recipe it starts what takes longest first, tells you what to do while you wait, and times only the waiting. It changes nothing.
- It can **structure a recipe** for you (optional): "Structure the lasagne", or the prompt _Structure a recipe_ ("all" for every recipe without an up-to-date structure). It splits the method into parts and steps, links each step to the ingredients it uses, and marks durations and waiting time. The recipe then gets _As written / Structured_ next to _Method_, with a timeline and _Meanwhile_ hints. It never changes the ingredients or what goes on the list; edit the recipe and the structure is marked as outdated until you ask again.

- It can **sort products into categories** (full access): "Sort all our products into categories", or the prompt _Sort products into categories_ ("all" for every product, else what's on the list). It may add a category when none fits, and rename or remove one when you ask. What someone in the family picked themselves (buttermilk under _Baking_) stays as it is: the assistant tells you where it disagrees and changes it only after you say yes in the conversation. Reading categories works with every key.

## Privacy

Nothing is connected until a family member creates a connection. The server never sends anything by itself; the assistant fetches what it needs. But what a hosted assistant reads (your list, week, recipes) then goes to the company running that assistant. Connect only assistants you trust. Revoking works immediately.

## What a connection may do

| Choice in the app | Scope | Can |
|---|---|---|
| Read only | `read` | Read the list, regulars, week, expiry dates, recipes (with steps, and amounts for any number of servings), what still needs checking |
| Read and add | `add` | Read the list, add products, plan meals. Good for voice assistants and a kitchen tablet |
| Everything | `full` | Everything above, plus changing and removing entries, ticking, moving and marking meals, notes on days and the family note, importing and saving recipes, sorting products into categories |

## Connect

There are two ways, and both end up as a connection under **Settings → Connections** that you can revoke. Which one depends on what the assistant offers, not on which assistant it is.

### Assistants that sign in (OAuth)

For MCP clients that connect through a browser approval, such as custom connectors in AI chat apps (claude.ai and others).

1. In the app, **Settings → Connections** shows the MCP address under _Sign in from the assistant_ (`https://shopping.example.com/mcp`). Copy it.
2. In the assistant, add a custom connector or MCP server with that URL. Nothing else: no key, no client id.
3. The assistant opens MiseEnCart's approval page (sign in first if this browser isn't signed in). Choose a name, who it acts as and what it may do, then **Allow**. The assistant's prompts and spoken answers use the language of the phone you approve on.
4. The connection appears under **Settings → Connections**.

### Clients with a key

For MCP clients without sign-in (terminal tools, editors, desktop apps with a config file), and for Home Assistant, dashboards and scripts.

1. In the app: **Settings → Connections → Connection with a key**. Give it a name ("Home Assistant"), choose who it acts as and what it may do, and tap **Create connection**. Copy the key (`mc_…`) right away: it is shown once, together with the header line and the addresses.
2. Give the client the URL and the header `api-key: mc_1_…`. Clients that only offer a bearer-token field can use `Authorization: Bearer mc_1_…`. Some examples:

   A JSON config for remote MCP servers (the common shape, used by many clients and a project's `.mcp.json`):

   ```json
   {
   	"mcpServers": {
   		"misencart": {
   			"type": "http",
   			"url": "https://shopping.example.com/mcp",
   			"headers": { "api-key": "mc_1_…" }
   		}
   	}
   }
   ```

   Claude Code:

   ```sh
   claude mcp add --transport http misencart https://shopping.example.com/mcp \
     --header "api-key: mc_1_…"
   ```

   Clients that only speak stdio can use a bridge such as `mcp-remote`: command `npx`, args `["mcp-remote", "https://shopping.example.com/mcp", "--header", "api-key: mc_1_…"]`.

The key goes in a header, never in the URL. Many MCP clients also offer the ready-made prompts _What do I still need to buy?_, _Put on the list_, _Plan my week_, _Structure a recipe_, _Cook along_, _Sort products into categories_ and _Is anything expiring?_ (in the language of the phone that made the connection), and can attach the list, week or a recipe as a resource.

## Voice and shortcuts: `POST /api/add`

For things that don't speak MCP: Home Assistant, Siri Shortcuts, a webhook, a script. Use a key with **Read and add** or **Everything**, in the same `api-key` (or `Authorization: Bearer`) header.

Request (JSON; a form with the same fields or plain text also works):

```json
{ "text": "milk, 2 onions", "list": "weekly", "request_id": "optional-unique-id" }
```

`list` is `weekly` (default) or `bulk`. With a `request_id`, a retried request doesn't add twice.

Answer:

```json
{
	"list": "weekly",
	"added": [
		{ "input": "milk", "product": "Milk", "new_product": false, "amount_on_list": null },
		{ "input": "2 onions", "product": "Onions", "new_product": false, "amount_on_list": "2" }
	],
	"failed": [],
	"speech": "Put Milk and Onions on the list."
}
```

`amount_on_list` is the amount now on the list (`null` when none was given). `speech` is one sentence to read out, in the language of the phone that made the key. A voice assistant can't answer "Did you mean …?", so this endpoint never asks back: a word that is the same product give or take a plural ("tomato" → _Tomatoes_) goes to that product, anything else unknown becomes a new product. Duplicates are easy to merge in _Tidy up products_.

Errors: 400 no text or an unknown list, 401 a bad or revoked key, 403 a read-only key.

### Home Assistant

`configuration.yaml` (the key in `secrets.yaml`):

```yaml
rest_command:
  shopping_list:
    url: https://shopping.example.com/api/add
    method: POST
    headers:
      api-key: !secret misencart_key
    content_type: application/json
    payload: '{"text": "{{ items }}"}'
```

Call `rest_command.shopping_list` with `items: "milk, bread"` from an automation, script or a custom sentence ("put {items} on the list").

### Siri Shortcuts

_Dictate Text_ → _Get Contents of URL_ (method POST, header `api-key` with your key, JSON body with `text` = the dictated text) → _Speak Text_ with the `speech` field of the result.

## Dashboards: `GET /api/summary`

A few numbers for a dashboard tile, with any key (**Read only** is enough), in the same `api-key` (or `Authorization: Bearer`) header:

```json
{ "weekly": 7, "bulk": 2, "today": "Curry · Soup", "meals_left": 3, "to_check": 1, "expiring": 1 }
```

| Field | Meaning |
|---|---|
| `weekly`, `bulk` | Products still to buy on _Weekly_ and _Big shop_ (including those not bought last time) |
| `today` | Today's meals (skipped ones left out), `""` when nothing is planned |
| `meals_left` | Meals still planned from today to Sunday |
| `to_check` | Planned meals waiting for _Check ingredients_ |
| `expiring` | Products whose date is today, within two days or already past |

It only reads (apart from the key's _last used_ time under _Connections_).

### Homepage (gethomepage.dev)

Make a read-only key (**Settings → Connections**, _Read only_, "Homepage"), put it in Homepage's environment as `HOMEPAGE_VAR_MISENCART_KEY`, then in `services.yaml`:

```yaml
- Home:
    - MiseEnCart:
        icon: mdi-cart-outline
        href: https://shopping.example.com
        description: Shopping list and week menu
        widget:
          type: customapi
          url: https://shopping.example.com/api/summary
          refreshInterval: 60000
          headers:
            api-key: "{{HOMEPAGE_VAR_MISENCART_KEY}}"
          mappings:
            - field: weekly
              label: On the list
              format: number
            - field: today
              label: Today
            - field: to_check
              label: To check
              format: number
            - field: expiring
              label: Expiring
              format: number
```

A tile shows four fields at most; swap in `bulk` or `meals_left` as you like.

### Home Assistant sensor

```yaml
rest:
  - resource: https://shopping.example.com/api/summary
    headers:
      api-key: !secret misencart_read_key
    scan_interval: 300
    sensor:
      - name: Shopping list items
        value_template: "{{ value_json.weekly }}"
      - name: Dinner today
        value_template: "{{ value_json.today }}"
```

## Disconnect

**Settings → Connections → Revoke.** The next request from that assistant fails. Disabling a family in `/admin` also stops all its connections.

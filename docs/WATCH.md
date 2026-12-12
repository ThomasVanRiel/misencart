# Shop mode on a watch

Shop mode on a Wear OS watch: the list in the order of your round, tap to tick, long press for
_Not bought_. The watch talks to the server directly (Wi-Fi, LTE or through the phone's
Bluetooth), so it needs no phone app. The app lives in [`wear/`](../wear/README.md); this page is
how the server side works and how the two fit together.

## What the watch can do

Only shop mode, the same as on the phone:

- show one list (_Weekly_ or _Big shop_) in walking order, new products first, with the
  usual pauses as small gaps;
- _Start shopping_, tick, untick, _Not bought_ (with an optional reason), _Back on the list_,
  _Done shopping_.

It can't add, remove, change amounts, plan meals or check ingredients. Meals that still wait for
_Check ingredients_ are mentioned ("1 meal still to check on your phone") but don't block starting, as
on the phone's _Shop anyway_. The "Were you in …?" shop suggestion after a trip and the
expiry-date chips stay phone-only.

## Pairing

Like the OAuth device flow (RFC 8628), without the rest of OAuth:

1. The watch asks `POST /api/watch/pair` with `{ "device": "Pixel Watch 3" }` (its name,
   optional). No sign-in; every start counts against a per-IP limiter (20 an hour). Answer:
   `{ code: "K7P4-QX2M", deviceCode, expiresIn: 600, interval: 5, approveUrl }`.
2. The watch shows the code and polls `POST /api/watch/pair/poll` with `{ deviceCode }` every
   `interval` seconds: `{ status: "pending" }` until a member enters the code, then once
   `{ status: "approved", token, member, family }`, after that (or after ten minutes)
   `{ status: "expired" }`.
3. A signed-in member types the code under **Settings → Connections → Pair a watch** and
   picks who the watch ticks off as. _Open on phone_ on the watch opens `approveUrl`
   (`/connections?code=…#watch`) on the paired phone with the code filled in.

The code is 8 characters from `BCDFGHJKLMNPQRSTVWXZ23456789` (no vowels, no 0/O, 1/I), works once
and for ten minutes; wrong codes count against a per-IP limiter. `deviceCode` is 32 random bytes
and only its hash is kept. Pairings live in memory (`src/lib/server/auth/pairing.ts`): a restart
only interrupts a pairing in progress.

Approving creates an ordinary API token (`mc_<family>_<secret>`, see [MCP.md](MCP.md)) with scope
**`shop`**, labelled with the watch's name and the pairing phone's language as its `locale`. It is listed and revoked under Connections like any
other connection ("Shop mode on a watch"); revoking makes the watch's next request answer
401, and the watch goes back to pairing.

## Scopes

| scope | `/mcp`, `/api/add`, `/api/summary` | `/api/watch/list`, `/api/watch/mutations` |
|---|---|---|
| `read`, `add` | yes (per tool) | 403 |
| `full` | yes | yes |
| `shop` | 403 | yes |

`TOKEN_PATHS` in `src/hooks.server.ts` maps each token path to its scopes; `forMcp` and `forWatch`
(`src/lib/server/auth/api.ts`) check again. A 403 doesn't count as a guess. `shop` is not offered
in OAuth or when making a key by hand: only pairing makes it.

## API

Both need the token in `api-key` (or `Authorization: Bearer`), never in the URL. Cookies don't
work here. Unlike an agent's, the token's `locale` doesn't apply: the watch's own
`Accept-Language` decides the language of the amounts ("2 c. à s.").

### `GET /api/watch/list?list=weekly|bulk&since=<version>`

```json
{
	"version": 827,
	"list": { "id": 1, "kind": "weekly", "shop": "Delhaize Plus" },
	"lists": [{ "kind": "weekly", "open": 25 }, { "kind": "bulk", "open": 3 }],
	"trip": { "id": 11, "startedAt": "2026-12-10T14:41:58.692Z" },
	"mealsToCheck": 1,
	"entries": [
		{
			"id": 216,
			"name": "Karnemelk",
			"amount": "500 ml",
			"status": "not_bought",
			"reason": "sold_out",
			"unplaced": true,
			"gapBefore": false,
			"addedDuringTrip": false
		}
	]
}
```

Entries come in the order shop mode shows them (`groupByOrder`): `unplaced` first, then the
walking order. `shop` is null for a list's usual, unnamed shop. With `since` equal to the current
version the answer is `204 No Content`, so polling is cheap; stale trips are closed first, as for
the app. Built by `watchList()` in `src/lib/server/watch/list.ts`, over the same `getListView` the
app reads.

### `POST /api/watch/mutations`

`{ "mutations": [...] }` with `tick`, `untick`, `not_bought`, `start_trip` and `end_trip`, exactly as
`POST /api/mutations` takes them (`src/lib/mutations.ts`): a client id per mutation (replays are
applied once), `tripId` and the device time `at` on ticks, `reason: null` for no reason. Any
other type answers `{ ok: false, status: 400 }` for that item. Phones update live (`publish`).

## The watch app

- **Offline first.** Every tap goes into an outbox (kept on the watch, written before the tap is
  shown) and is shown at once on top of the last list. The outbox is sent in order whenever the
  server answers; items the server refuses with a 4xx (an entry someone else removed) are
  dropped, anything else is retried. A trip started without signal goes first, alone, and the
  taps after it get its id.
- **Polling, not SSE.** Every 15 seconds while shopping and every minute otherwise, only while the
  app is on screen, with `since`.
- **A tile** shows what's left from the last list loaded and opens shop mode.
- Kotlin, Compose for Wear OS, no other network or JSON libraries. Building and installing:
  [wear/README.md](../wear/README.md).

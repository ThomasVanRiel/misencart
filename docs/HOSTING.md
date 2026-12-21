# Hosting

MiseEnCart runs as one Docker container on a home server, behind a reverse proxy that handles HTTPS. This guide uses **nginx** with a free **Let's Encrypt** certificate from **certbot**. One server can host your own family and, if you like, friends' families, each with their own separate list.

Replace `shopping.example.com` with your own (sub)domain throughout.

**What you'll set up**

1. The container (section 1)
2. DNS, a certificate and nginx (sections 2–4)
3. On first start (section 5):
   - your family, at `/setup`: family name, family code, your name;
   - the admin password, at `/admin`: only for you, to invite friends and manage families.
4. Optionally, invite friends (section 6)

## 1 · Run the container

Each release publishes a ready-made image, `ghcr.io/thomasvanriel/misencart`, for amd64 and arm64 (e.g. a Raspberry Pi 4 or 5 with a 64-bit OS). You only need the compose file and the settings:

```sh
mkdir misencart && cd misencart
curl -fsSLO https://github.com/ThomasVanRiel/misencart/releases/latest/download/docker-compose.yml
curl -fsSL https://github.com/ThomasVanRiel/misencart/releases/latest/download/env.example -o .env
# edit .env: ORIGIN=https://shopping.example.com
docker compose up -d
curl -s http://127.0.0.1:8091/health   # {"status":"ok"}
```

To build from source instead: `git clone https://github.com/ThomasVanRiel/misencart.git`, then in that folder `cp .env.example .env`, edit it and `docker compose up -d --build`.

Settings in `.env`:

| Setting | What it does |
|---|---|
| `ORIGIN` | The public URL, exactly as people type it (scheme + host, no trailing slash). Required. |
| `MISENCART_VERSION` | Image version to run, e.g. `0.1.0`. Empty runs the latest release. See [Updating](#updating). |
| `HOST_PORT` | Port on the server that nginx connects to (default `8091`, only reachable from the server itself). |
| `TZ` | Your time zone, which decides what "today" is on the week menu (default `Europe/Brussels`). |
| `DEFAULT_LANGUAGE` | Language for phones that haven't picked one themselves. `auto` (default): the browser's language, English if that's not English, Dutch or French. `en`, `nl` or `fr`: that language for everyone. See [Languages](#languages). |
| `DEFAULT_ACCENT` | Accent colour for phones that haven't picked one in **Settings → Colour**: `green` (default), `teal`, `blue`, `plum` or `berry`. Each phone can still pick its own. |
| `DATA_PATH` | Optional folder on the server for all data, e.g. `/home/you/misencart-data` (must be owned by uid 1000). Empty uses the Docker volume `misencart-data`. |
| `BACKUP_KEEP` | Daily backups to keep per family (default `14`; `0` turns them off). |
| `SETUP_CODE` | Optional fixed setup code for the first start (see section 5). Leave empty to get a random one in the log. |
| `TRANSLATE_API_URL`, `TRANSLATE_API_KEY`, `TRANSLATE_MODEL` | Optional AI fallback for translating unknown ingredients in pasted English recipes, for Dutch and French families. Off when empty. Only ingredient names are sent. |

All data lives in `/data` inside the container: one database file per family under `/data/households/`, a small `/data/system.db` that lists the families and holds the admin password, and `/data/backups/`. On the server that is the Docker volume `misencart-data` (`docker volume inspect misencart_misencart-data --format '{{ .Mountpoint }}'`), or the folder in `DATA_PATH`.

To move existing data from the volume to a folder:

```sh
docker compose down
mkdir -p ~/misencart-data
sudo cp -a "$(docker volume inspect misencart_misencart-data --format '{{ .Mountpoint }}')/." ~/misencart-data/
sudo chown -R 1000:1000 ~/misencart-data
echo "DATA_PATH=$HOME/misencart-data" >> .env
docker compose up -d
```

Once the app runs fine from the folder, `docker volume rm misencart_misencart-data` removes the old copy.

## 2 · DNS

Point an `A` (and `AAAA`, if you have IPv6) record for `shopping.example.com` at your public IP, and forward ports 80 and 443 on your router to the server.

## 3 · Certificate with certbot

Install certbot with its nginx plugin (Debian/Ubuntu: `sudo apt install certbot python3-certbot-nginx`), then request a certificate. Port 80 must be reachable for the HTTP challenge:

```sh
sudo certbot certonly --nginx -d shopping.example.com
```

The certificate ends up in `/etc/letsencrypt/live/shopping.example.com/`. Certbot installs a systemd timer (or cron job) that renews it automatically; check with:

```sh
sudo certbot renew --dry-run
```

## 4 · nginx site

Create `/etc/nginx/sites-available/misencart.conf`:

```nginx
upstream misencart {
    server 127.0.0.1:8091;   # HOST_PORT from .env
    keepalive 8;
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name shopping.example.com;

    return 301 https://$host$request_uri;
}

server {
    # nginx ≥ 1.25.1 prefers "listen 443 ssl;" plus a separate "http2 on;".
    # Keep the same listen options in every site on port 443, or nginx warns.
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name shopping.example.com;

    ssl_certificate     /etc/letsencrypt/live/shopping.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/shopping.example.com/privkey.pem;

    # TLS (Mozilla "intermediate"); fine to replace with your own shared snippet
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_timeout 1d;
    ssl_session_cache shared:SSL:10m;
    ssl_session_tickets off;

    # Security headers
    add_header Strict-Transport-Security "max-age=63072000" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "same-origin" always;
    add_header X-Frame-Options "DENY" always;

    # Pasted shopping lists and recipes are small
    client_max_body_size 1m;

    access_log /var/log/nginx/misencart-access.log;
    error_log  /var/log/nginx/misencart-error.log;

    # Shared proxy settings
    proxy_http_version 1.1;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host  $host;
    proxy_set_header Connection        "";

    # Live updates (Server-Sent Events): no buffering, long-lived connection
    location = /api/stream {
        proxy_pass http://misencart;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 1h;
    }

    location / {
        proxy_pass http://misencart;
    }
}
```

Enable it and reload:

```sh
sudo ln -s /etc/nginx/sites-available/misencart.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Notes:

- **Live updates** use Server-Sent Events on `/api/stream`. Without `proxy_buffering off`, changes from other phones arrive late or in bursts.
- **Client IPs**: the app reads the last `X-Forwarded-For` hop (set by `proxy_add_x_forwarded_for`) to rate-limit wrong codes per IP, so a client can't spoof it. If nginx runs on another machine, drop `127.0.0.1:` from the port mapping in `docker-compose.yml` and firewall the port to the proxy's IP.
- **Assistants (MCP)** use `POST /mcp` with a token header (`api-key`); voice assistants and shortcuts use `POST /api/add`, dashboards such as Homepage `GET /api/summary`, the same way. Responses are plain JSON (no streaming), so the regular `location /` block is enough; no extra nginx config. Wrong tokens are rate-limited per IP like wrong codes. See [ASSISTANTS.md](ASSISTANTS.md) for connecting Claude, Home Assistant or Siri. Clients that sign in through a browser (claude.ai custom connectors) use OAuth: they find `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server` and send the person to `/oauth/authorize`. The `location /` block covers those too; if you have a separate `location /.well-known/` block (for certbot), make sure it only matches `/.well-known/acme-challenge/`.
- **Extra restrictions** (IP allow-lists, geo-blocking, fail2ban) can be added as usual.

## 5 · First start: your family and the admin password

A fresh install has no families and no admin password yet. Both are claimed with a one-time **setup code**, so a stranger who finds the site first can't take it over. The code is printed in the log on every start while something still needs setting up:

```sh
docker compose logs misencart | grep "setup code"
# [misencart] No family yet. Open /setup and enter this setup code: 3F9A1C27B0
# [misencart] No admin password yet. Open /admin and enter this setup code: 3F9A1C27B0
```

(A random code changes on every restart. To choose one yourself, set `SETUP_CODE` in `.env` before starting.)

**Your family**: open `https://shopping.example.com`. You land on **/setup**:

1. Enter the setup code.
2. Choose your **family name** (e.g. "The Millers"). Everyone in your family signs in with this name.
3. Choose the **family code** (at least 8 characters) and enter it twice. Share it with your family.
4. Enter your own name.

Others in your family then open the site on their phone, sign in with the family name and code, and pick their name under "Who are you?". A phone stays signed in for a year after its last use; the round button with your initial (top right) shows who the phone is and leads to Settings.

**The admin password**: open **`https://shopping.example.com/admin`**:

1. Enter the same setup code.
2. Choose the **admin password** (at least 12 characters) and enter it twice.

That's yours alone: it is separate from every family code, nothing in the app links to `/admin`, and a family code doesn't open it. `/admin` stays signed in on that device for 30 days of use; "Sign out on this device" signs out.

Wrong codes and passwords are rate-limited: 5 attempts per IP and per family per 15 minutes, and all sign-ins pause for an hour after 30 failures from any addresses. A wrong family name gets the same answer as a wrong code, so the login doesn't reveal which families exist.

## 6 · Hosting friends

Friends don't need to host anything. Each invited family gets its own list, recipes, learning and loyalty cards, in its own database file. There is no open sign-up.

**To invite a friend:**

1. Open `/admin` and tap **Create invitation**.
2. Copy the link and send it (it works once and for 14 days).
3. Your friend opens it on their phone. It first explains what the app is and how to put it on the home screen (the same page as `/welcome`, which you can also send to people before inviting them), then they choose their own family name, family code and name, just like you did. The page tells them, honestly, that the server owner can in principle see their data, and links to the source code.
4. They share their family name and code with their household; everyone signs in on `https://shopping.example.com`.

**What you can do in `/admin`:**

| Action | What happens |
|---|---|
| **Create invitation** | A new one-time link (14 days). |
| **Revoke** (under open invites) | An unused link stops working. |
| **Rename** | Renames a family; they sign in with the new name on new phones (signed-in phones are unaffected). |
| **New family code** (under Rename) | For a family that forgot its code: sets a new random code, shown once for you to pass on, and signs out all their phones. |
| **Disable / Enable again** | A switched-off family can't sign in; their data stays. |
| **Remove** (under Shared recipes) | Takes a shared recipe off the server, as if the family stopped sharing it: families that added it keep their own copy. Only you see which family shared what; the family can share it again. |

Be honest with friends: whoever runs the server can technically read the families' data. The data isn't encrypted per family.

## Languages

The app speaks English, Dutch (Flemish) and French. **Each phone has its own language**, not each family or server: one family can have a phone in Dutch and one in French.

**Which language a phone gets:**

1. The language picked on that phone in **Settings → Language**, if any. The phone remembers it.
2. Otherwise `DEFAULT_LANGUAGE` from `.env`:

| `DEFAULT_LANGUAGE` | A phone that hasn't picked a language gets |
|---|---|
| `auto` (default) | The browser's language when it's English, Dutch or French; English otherwise. |
| `en`, `nl` or `fr` | That language, whatever the browser says. |

To change it, edit `.env` and run `docker compose up -d`. Phones that picked a language in Settings keep it.

> Before December 2026 a phone whose browser asked for none of the three languages got Dutch; now it gets English. A Dutch-speaking server can keep the old behaviour with `DEFAULT_LANGUAGE=nl` (phones that picked a language keep it either way).

**Addresses are translated too, and every language works everywhere.** The app writes links in the phone's language. Every language's address opens on every server and every phone, whatever `DEFAULT_LANGUAGE` says. A link opens in the reader's own language, so a Dutch phone can share a link with a French one. The English addresses from before keep working (bookmarks, phones with the app on their home screen, links already sent).

| Page | Dutch | English | French |
|---|---|---|---|
| List (start page) | `/` | `/` | `/` |
| Week menu | `/week` | `/week` | `/semaine` |
| Shop | `/winkel` | `/shop` | `/magasin` |
| Recipes | `/recepten` | `/recipes` | `/recettes` |
| Paste a recipe | `/recepten/importeren` | `/recipes/import` | `/recettes/importer` |
| Check ingredients | `/nakijken` | `/check` | `/verifier` |
| Products | `/producten` | `/products` | `/produits` |
| Loyalty cards | `/kaarten` | `/cards` | `/cartes` |
| Settings | `/instellingen` | `/settings` | `/reglages` |
| Connections | `/koppelingen` | `/connections` | `/connexions` |
| Who are you? | `/wie` | `/who` | `/qui` |
| Shared recipes (public) | `/gedeeld` | `/public` | `/partage` |
| Welcome page (public) | `/welkom` | `/welcome` | `/bienvenue` |

Nothing to set up in nginx for this: the `location /` block in section 4 covers every address.

**Never translated:**

- `/login`, `/setup`, `/admin`, `/api/…`, `/mcp`, `/oauth/…` and `/health`: assistants, OAuth clients and your proxy rely on them, so they are the same in every language.
- Product and recipe names, including the recipe name in a shared link (`/gedeeld/pasta-pesto`, `/partage/pasta-pesto`): they stay as the family typed them.
- Assistants (MCP prompts, `/api/add`'s spoken answer) use the language of the phone that connected them, shown under **Settings → Connections**. Connections made before this answer in Dutch; to change one, remove it and connect again from a phone in the language you want.

Typing and pasting work in every language on every phone, whatever language the screen is in: "2 blikjes", "2 cans" and "2 boîtes" are the same amount.

## Upgrading from a single-family install

Versions before multi-family hosting kept everything in `/data/misencart.db`. On the first start of a newer version:

- that database becomes the first family, called **"Ons gezin"** (Dutch for "our family", as those installs were Dutch-only), in place (nothing is moved). It keeps its Dutch names: its family language is Dutch;
- existing phones stay signed in;
- your existing family code keeps working, even if it's shorter than 8 characters.

Then:

1. `docker compose logs misencart | grep "admin password"` and open `/admin` to set the admin password (section 5).
2. In `/admin`, tap **Rename** on "Ons gezin" and give it the name your family will sign in with on new phones.

Make sure phones are online and synced before updating: changes made without signal that are still waiting on a phone at that moment are discarded by this particular update.

## Updating

```sh
cd misencart
docker compose pull
docker compose up -d
```

Database migrations (system and every family) run automatically when the container starts. [Releases](https://github.com/ThomasVanRiel/misencart/releases) list what changed (also in [CHANGELOG.md](../CHANGELOG.md)); read them before updating, as they mention anything you need to do. New settings appear in the release's `docker-compose.yml` and `env.example`: download them again if you want them, keeping your own values in `.env`.

To stay on one version, set `MISENCART_VERSION` in `.env` (e.g. `0.1.0`, or `0.1` for that version's fixes) and change it when you're ready to update. Going back to an older version than the one that last ran isn't supported: its migrations may not match the database, so restore a backup from before the update instead.

Built from source: `git pull` and `docker compose up -d --build`.

## Backups

The app backs up every family's database, and `system.db`, every day by itself, using SQLite's online backup (safe while it runs), into `/data/backups/`, named `<family>-<date>.db` and `system-<date>.db`. It keeps the newest 14 per file; change that with `BACKUP_KEEP`.

Make one by hand:

```sh
docker compose exec misencart node scripts/backup.mjs
```

Copy the backups off the machine regularly, for example nightly from cron:

```sh
docker compose cp misencart:/data/backups ./misencart-backups
```

**To restore a family**: stop the app (`docker compose stop`), copy its backup over that family's file (`/data/households/<family>.db`, or `/data/misencart.db` for an upgraded install) and delete the `-wal` / `-shm` files next to it, then start again (`docker compose start`). Restoring `system.db` brings back the list of families, invites and the admin password as they were.

## Troubleshooting

**I forgot the admin password.**

```sh
docker compose exec misencart node scripts/reset-admin.mjs
docker compose restart misencart
docker compose logs misencart | grep "admin password"
```

Then open `/admin` with the new setup code and choose a new password. Families and their data are not touched.

**A family forgot its family code** (yours or a friend's): in `/admin`, tap **Rename** on that family, then **New family code**. Pass the code on; their phones need to sign in again with it.

**There's no setup code in the log.** It's only printed while a family or the admin password still needs setting up. Look further back (`docker compose logs misencart`), or restart to print a new one.

**"Family name or code is wrong." although it's right.** Check the family name (case and accents don't matter, but the name does: maybe it was renamed in `/admin`), and whether the family was switched off.

**"Too many wrong attempts".** Wait 15 minutes (or an hour after many failures from different addresses). Restarting the app also clears the counters.

**Forms fail with "Cross-site POST form submissions are forbidden".** `ORIGIN` in `.env` doesn't match the address in the browser exactly (`https://`, no trailing slash, same host). Fix it and `docker compose up -d`.

**The app is in the wrong language.** On that phone: Settings → Language (Instellingen → Taal, Réglages → Langue). For phones that haven't picked one, see `DEFAULT_LANGUAGE` under [Languages](#languages).

**Other phones see changes late.** nginx is buffering `/api/stream`; check the `location = /api/stream` block from section 4.

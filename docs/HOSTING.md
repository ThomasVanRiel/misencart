# Hosting

MiseEnCart runs as one Docker container on a home server. A reverse proxy in front of it terminates HTTPS. This guide uses **nginx** with a free **Let's Encrypt** certificate from **certbot**.

Replace `boodschappen.example.com` with your own (sub)domain throughout.

## 1 · Run the container

```sh
git clone https://github.com/ThomasVanRiel/misencart.git
cd misencart
cp .env.example .env
# edit .env: ORIGIN=https://boodschappen.example.com
docker compose up -d --build
curl -s http://127.0.0.1:8091/health   # {"status":"ok"}
```

The container is published on `127.0.0.1:8091` only (change `HOST_PORT` in `.env` if that port is taken), so it's reachable just from the server itself (and from nginx). The database lives in the Docker volume `misencart-data` at `/data/misencart.db`.

`ORIGIN` must match the public URL exactly (scheme + host, no trailing slash), otherwise SvelteKit rejects form submissions as cross-site.

## 2 · DNS

Point an `A` (and `AAAA`, if you have IPv6) record for `boodschappen.example.com` at your public IP, and forward ports 80 and 443 on your router to the server.

## 3 · Certificate with certbot

Install certbot with its nginx plugin (Debian/Ubuntu: `sudo apt install certbot python3-certbot-nginx`), then request a certificate. Port 80 must be reachable for the HTTP challenge:

```sh
sudo certbot certonly --nginx -d boodschappen.example.com
```

The certificate ends up in `/etc/letsencrypt/live/boodschappen.example.com/`. Certbot installs a systemd timer (or cron job) that renews it automatically; check with:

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
    server_name boodschappen.example.com;

    return 301 https://$host$request_uri;
}

server {
    # nginx ≥ 1.25.1 prefers "listen 443 ssl;" plus a separate "http2 on;".
    # Keep the same listen options in every site on port 443, or nginx warns.
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name boodschappen.example.com;

    ssl_certificate     /etc/letsencrypt/live/boodschappen.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/boodschappen.example.com/privkey.pem;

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

## 5 · First run: choose the household PIN

Open `https://boodschappen.example.com`. A fresh install sends you to **/setup**, which asks for a one-time **setup code**, so a stranger who finds the site first can't claim it. Get it from the log:

```sh
docker compose logs misencart | grep "setup code"
```

(or set `SETUP_CODE` in `.env` before the first start). Choose the household PIN (at least 6 characters) and your name. Everyone else signs in once per phone with that PIN and picks their name under "Wie ben je?". Devices stay signed in for a year after their last use.

Wrong PINs are rate-limited: 5 attempts per IP per 15 minutes, and all sign-ins pause for an hour after 30 failures from any addresses.

### Notes

- **Live updates** use Server-Sent Events on `/api/stream`. Without `proxy_buffering off`, changes from other phones arrive late or in bursts. The app sends a keep-alive every 25 s, so `proxy_read_timeout` only needs to be longer than that; 1 h is generous.
- **Forwarded headers**: `docker-compose.yml` tells the app to trust `X-Forwarded-Proto` and `X-Forwarded-Host`, which this config sets. The app port is bound to localhost, so nothing else can spoof them. If nginx runs on another machine, publish the port on the LAN instead (drop `127.0.0.1:` from the port mapping in `docker-compose.yml`) and firewall it to the proxy's IP.
- **Extra restrictions** (IP allow-lists, geo-blocking, fail2ban) can be added as usual on top of the app's PIN.
- **Client IPs**: the app reads the last `X-Forwarded-For` hop (set by `proxy_add_x_forwarded_for`) to rate-limit per IP, so a client can't spoof it.

## Updating

```sh
cd misencart
git pull
docker compose up -d --build
```

Database migrations run automatically when the container starts.

## Backups

The app backs up its database every day by itself, using SQLite's online backup (safe while it runs), into `/data/backups/` inside the volume. It keeps the newest 14; set `BACKUP_KEEP` in `.env` to change that (`0` turns it off).

Make one by hand:

```sh
docker compose exec misencart node scripts/backup.mjs
```

Copy the backups off the machine regularly, for example nightly from cron:

```sh
docker compose cp misencart:/data/backups ./misencart-backups
```

To restore: stop the app, copy a backup over `/data/misencart.db` in the volume (and delete `misencart.db-wal` / `-shm` next to it), then start it again.

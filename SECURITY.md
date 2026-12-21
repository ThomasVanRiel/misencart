# Security

MiseEnCart holds a household's lists, sign-in codes and, if connected, assistant tokens, so security reports are welcome.

## Reporting a vulnerability

Please don't open a public issue. Use **[Report a vulnerability](https://github.com/ThomasVanRiel/misencart/security/advisories/new)** on GitHub (Security tab), which reaches the maintainer privately. Include the version (`MISENCART_VERSION` or the image tag), what you found and how to reproduce it.

You'll get an answer within a week. Fixes go into a new release; the advisory is published once that release is out.

## Supported versions

Only the latest release gets security fixes. Update with `docker compose pull && docker compose up -d`.

## Scope

In scope: the app and its image (sign-in, sessions, rate limiting, `/admin`, `/mcp`, OAuth, `/api/*`, one family seeing another's data, the public recipe page revealing which family shared a recipe).

Out of scope: your reverse proxy, TLS and server setup (see [docs/HOSTING.md](docs/HOSTING.md)), and the server owner reading families' data: hosted families are told the owner can.

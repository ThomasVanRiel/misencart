# Changelog

What changed in each release, newest first. Read the release you're updating to before running `docker compose pull`: anything you need to do is listed under **Upgrading**. Versions follow [semantic versioning](https://semver.org); until 1.0, a minor version (0.x) may need such a step.

<!-- A tag vX.Y.Z publishes the section "## X.Y.Z" below as the release notes (.github/workflows/release.yml). -->

## Unreleased

- A free note for the family on the week menu, under _Use by_: one box that shows formatting as you type (headings, bold, lists, to-dos to tick, links) and saves itself; assistants with full access can change it (`set_family_note`).
- The week opens the next day once its last day has a meal, even with free days before it.
- Notes on a day of the week menu ("Grandma visits"), apart from its meals; assistants with full access can set them too (`set_day_note`).
- The list can be ordered by _Last added_ instead of by category; remembered per device.

## 0.1.0 (2026-12-21)

First release with a published image: `ghcr.io/thomasvanriel/misencart:0.1.0` (amd64 and arm64).

- Shared shopping list for a household, live on every phone, with an offline shop mode and loyalty cards.
- Learns walking order per shop, what's usually in stock, regulars, amounts and other names for products, from use alone.
- Week menu and recipes (recipes inside recipes, pasted recipes mapped to your own products), with a check screen that merges a week's ingredients.
- MCP server and OAuth for Claude and other assistants; `/api/add` for Home Assistant and Siri; `/api/summary` for dashboards.
- Several families on one server, invite-only, each with its own database; recipes can be shared between families and on a public page.
- English, Dutch (Flemish) and French.

### Upgrading

- From a source build (`docker compose up -d --build`): download the release's `docker-compose.yml` and `env.example`, copy your values into the new `.env`, then `docker compose pull && docker compose up -d`. Your data stays where it is (the `misencart-data` volume or `DATA_PATH`).
- `TRANSLATE_API_URL`, `TRANSLATE_API_KEY` and `TRANSLATE_MODEL` in `.env` now reach the container; before, compose didn't pass them on.

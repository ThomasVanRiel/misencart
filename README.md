# MiseEnCart

*Mise en place, but for your cart: everything ready before you shop.*

A self-hosted shopping list for one household, mobile first, with just enough intelligence:

- recipes as presets: pick this week's meals, tick what's actually missing;
- learns what's usually in stock, your regulars, and **the order you walk through your shop**;
- one shared, live list the whole family can add to, with forgiving fuzzy search;
- optional extras: expiry dates that show up in the week menu, "didn't buy" reasons, English recipe import.

It's deliberately **not** a pantry or stock-management system.

UI language: Dutch. Status: design done, implementation starting. See the [roadmap](docs/ROADMAP.md).

## Screens

Design mockups (Dutch UI). Names, meals and dates are placeholders.

<table>
<tr>
<td align="center" width="25%"><img src="docs/screenshots/main.png" alt="Deze week: weekly menu with made/skipped marks, drag handles and an expiry warning" width="200"><br><sub><b>Deze week</b><br>menu, ✓/✕, verslepen</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/review.png" alt="Ingrediënten nakijken: merged ingredients split into to buy and probably in stock" width="200"><br><sub><b>Nakijken</b><br>te kopen / wellicht in huis</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/list.png" alt="Shared shopping list in learned walking order" width="200"><br><sub><b>Lijst</b><br>gedeeld, in looprichting</sub></td>
<td align="center" width="25%"><img src="docs/screenshots/add.png" alt="Quick add sheet with fuzzy search" width="200"><br><sub><b>Snel toevoegen</b><br>fuzzy zoeken</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/screenshots/shop.png" alt="In-shop mode: whole list, ticked items stay in place, not-bought reasons and optional expiry date" width="200"><br><sub><b>In de winkel</b><br>hele lijst, niet gekocht, houdbaarheid</sub></td>
<td align="center"><img src="docs/screenshots/import.png" alt="Pasting an English recipe mapped to Dutch products" width="200"><br><sub><b>Recept plakken</b><br>Engels → jouw producten</sub></td>
<td align="center"><img src="docs/screenshots/recipe.png" alt="Recipe editor with optional ingredient switches" width="200"><br><sub><b>Recept bewerken</b><br>optionele ingrediënten</sub></td>
<td></td>
</tr>
</table>

<img src="docs/screenshots/desktop.png" alt="Large-screen week planning: library, week and live list in three columns" width="100%">
<p align="center"><sub><b>Groot scherm</b>: recepten slepen naar de week, live lijst ernaast</sub></p>

## Docs

- [Design](docs/DESIGN.md): what and why, in two pages
- [Screens](docs/SCREENS.md): behaviour per screen, visual style
- [Data model](docs/DATA_MODEL.md): tables, event log, learning logic, sync
- [Roadmap](docs/ROADMAP.md)
- [Mockups](docs/mockups/) and [screenshots](docs/screenshots/)

## Running it

Coming with milestone M0: Docker image + `docker-compose.yml`, intended to run on a home server behind a reverse proxy with HTTPS.

## Development

Built in the open with [Claude Code](https://claude.com/claude-code); see [CLAUDE.md](CLAUDE.md) for project conventions.

## License

To be decided.

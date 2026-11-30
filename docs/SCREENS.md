# Screens

The reference mockups are in [`mockups/`](mockups/) (one HTML file per screen, inline styles; they need the design tool's runtime to render, but the markup is readable). This file describes behaviour; the mockups show the look. UI copy is Dutch.

## Visual style

- Fonts: **Bricolage Grotesque** 700 for headings, **Inter** 400/500/600 for everything else.
- Colours: ground `#F6F7F5`, surface `#FFFFFF`, ink `#1B1F1D`, muted text `#5E6662`, borders `#E6E9E6` / `#D5DAD6`, primary green `#2F7D4F` (dark `#21603B`, tint `#EEF5F0`), warning orange `#9A4414` (tint `#FBEFE6`, border `#EBCDB8`).
- Radius 12–14 px for cards and inputs; touch targets ≥ 44 px (shop mode ≥ 58 px rows).
- Icons: simple stroke SVGs. No emoji.
- Text contrast ≥ 4.5:1.

## Navigation (phone)

Bottom tab bar on Week, Lijst and Recepten: three tabs (icon + label) plus a round green **+** button at the right that opens *Snel toevoegen* as a bottom sheet from anywhere.

- The app opens on **Lijst**.
- A round button with the member's initial, top right on Week, Lijst and Recepten, opens **Instellingen**: who this phone is (switch), the family, Klantenkaarten, Gezinnen beheren (admin family only), sign out.
- The Week tab shows an orange dot when meals are waiting to be checked.
- *Nakijken* opens as a sheet over Week, or from the banner on Lijst.
- *In de winkel* is full screen without tabs; *Klaar met winkelen* returns to Lijst.
- *Recept bewerken* and *Recept plakken* are pushed pages with a back link.
- The back gesture always closes the top sheet first.

## 1 · Deze week (`Main.dc.html`)

- Header: "Week 49 · 30 nov – 6 dec", title, "Zichtbaar voor het gezin".
- Seven day rows (Ma–Zo). Each row shows: meal title, an optional second line (most urgent expiry, or a warning), who added it (if not you), and a drag handle. Empty days show "+ Maaltijd toevoegen".
- Today's and past rows show **✓ Gemaakt / ✕ Niet gemaakt** buttons instead of the drag handle. Nothing moves automatically during the week.
- Drag a meal (long-press on phone) to another day; dropping on an occupied day stacks them (`position`).
- Expiry warning (orange) when a `use_by` date falls before the meal's day, with a suggestion card: "Tacos naar woensdag? … Verplaatsen".
- "Al even niet gemaakt": chips of recipes with weeks since last made; tap to add to the first free day.
- Primary button when something needs checking: "Pizza-avond: 3 nakijken" (or "26 ingrediënten nakijken" after Monday planning).
- "Nog te maken" group at the top when meals carried over from last week.

## 2 · Ingrediënten nakijken (`Review.dc.html`)

- Subtitle: "4 maaltijden · samengevoegd tot 22 producten · 3 al op de lijst".
- **Te kopen**: ticked rows: product, merged quantity, which meals ("Curry, Tacos ×2"), with notes like "één bosje volstaat".
- **Wellicht in huis**: unticked rows with the reason ("9 van de laatste 10 keer overgeslagen"). Collapsed after 4 with "+ 8 meer".
- Optional recipe ingredients start unticked.
- Products already on the list are merged and not shown again.
- Button: "15 producten op de lijst zetten". Every decision is logged (`check_decision`).

## 3 · Lijst (`List.dc.html`)

- Tabs: "Wekelijks · 14" / "Grote inkoop · 3".
- Banner when meals wait for checking: "Tom voegde Pizza-avond toe · nog 3 ingrediënten na te kijken · Nakijken ›".
- Add bar ("Product of recept toevoegen…") opens the add sheet.
- "Vaste producten die nog niet op de lijst staan": dashed chips (+ Brood, + Yoghurt, + Eieren).
- "Nieuw · krijgt een plek bij je volgende ronde": items without a learned position.
- "In de volgorde van je ronde": everything else, with small gaps where you usually pause. Each row: name, amount, source line ("Curry, Tacos", "Door Lies, Tom · ma niet gekocht: uitverkocht").
- Tap the circle to tick, the name to edit (amount, remove). Remove straight from the row with the ✕ or by swiping left ("Weg"); undo toast.
- Button: "Start met winkelen".

## 4 · In de winkel (`Shop.dc.html`)

- Sticky header: back, "Scherm blijft aan" (Wake Lock API), progress "nog 7 van 15", bar, "7 in de kar · 1 niet gekocht".
- "Nog geen plek · vink aan waar je ze vindt" group first; then the **whole list** in walking order, with gap separators.
- Tap a row to tick: it stays in place, greyed and struck through. Tap again to untick.
- Swipe left → **Niet gekocht** (stays on the list), optional reason chips: Uitverkocht / Te duur / Niet nodig, plus Ongedaan.
- After ticking a product you've dated before: optional inline date chips (e.g. di 1/12, wo 2/12, Datum…) and a toggle *Te gebruiken tot* / *Ten minste houdbaar*. Ignoring it is fine. Long-press any row to add a date manually.
- "Klaar met winkelen": ends the trip. Unticked and not-bought items stay on the list. The trip also ends after ~60 min without ticks.
- Must keep working offline (queue ticks).

## 5 · Snel toevoegen (`Add.dc.html`, bottom sheet)

- Search field focused on open. Results update per keystroke; products and recipes are mixed and labelled PRODUCT / RECEPT.
- The top result is highlighted; **Enter adds it** and clears the field for the next entry; undo toast.
- Shows state: "Staat al op de lijst ×6 → wordt ×8".
- Last option: "+ "tomaaten" als nieuw product aanmaken", with "Bedoel je Tomaten?" when close to an existing product.
- Hint: "Tikfouten mogen · "melk, brood, eieren" voegt er drie toe · plak een hele lijst".
- Below: library grid with filters Alles / Recepten / Producten / Grote inkoop. Buttons: "Nieuw recept", "Recept plakken".
- Adding a recipe from this sheet sends its ingredients straight to the check screen (a one-off, not a planned meal). To plan it, add it from Week instead, where recipes become meals.

## 6 · Recept plakken (`Import.dc.html`)

- Name field (pre-filled, translated). One row per source line: the original line in grey italics above the matched product, amount and status: **Bekend** / **Nieuw** / **Kies** (two choice chips).
- Note: "“onions”, “coriander” … worden onthouden."
- Button: "Recept bewaren · 6 ingrediënten". The original English text is kept.

## 7 · Weekplanning op groot scherm (`Desktop.dc.html`)

- Top bar: app name, tabs (Week, Lijst · 14, Recepten & producten, Producten opruimen), keyboard hints (`/` zoeken, `Enter` toevoegen).
- Three columns that wrap on narrow widths: library (search + draggable recipes/products with +), week (day rows, drop target highlighted, check banner opening a side panel), live list.
- "Producten opruimen" (not drawn): table of products with aliases and learned values; merge, rename, adjust order.

## 8 · Recept bewerken (`Recipe.dc.html`)

- Name; servings stepper and optional time (min) below it. Ingredient rows: amount, product, **optioneel** switch, drag handle. "+ Ingrediënt toevoegen · typ "2 uien"" uses the same fuzzy add; recipes show up too (tagged *recept*) and become sub-recipe rows with a factor (×1, ×½) instead of an amount. "2 bolognese" adds it ×2.
- "Bereiding & originele tekst ›" opens the stored text. "Recept verwijderen" at the bottom (archives; history is kept).
- **Delen met iedereen** switch with an explanation, an optional "Naam bij het recept" (pre-filled with the member's name) and, once shared, "Bekijk op de receptenpagina ›".
- "Gebruikt in: Lasagne" when other recipes use this one.
- A linked (shared by another family) recipe opens read-only: "Gedeeld door Lies · Volgt het origineel", ingredients (sub-recipes link through), Bereiding, *Op de lijst zetten*, *Eigen kopie maken*, *Uit mijn recepten halen*.

## 9 · Gedeelde recepten (`/public`, not drawn)

- Works without signing in (shareable link); "‹ Recepten" only when signed in. Linked from the Recepten tab ("Gedeelde recepten ›").
- Filter card (a plain GET form): Zoek op naam, Met ingrediënt, Door (authors), Tijd (Hoogstens 15/30/45/60/90 min); "Wis filters".
- Cards: name, "door Lies · 25 min · 4 porties", "Met Bolognese, Bechamel".
- Detail: name, the same meta line, ingredients (sub-recipes link to their own page), Bereiding. Signed in: *Op de lijst zetten* (links it, plans it, opens Nakijken) and *Toevoegen aan mijn recepten* (or *Openen bij mijn recepten* if already there). Signed out: a note with a link to sign in.

## Recepten tab (not drawn)

Same library grid as in the add sheet, full screen, with search and filters. Tiles show "5 ingrediënten · 25 min · gedeeld". Tapping a recipe opens *Recept bewerken*; tapping a product opens a small product sheet (rename, aliases, preferred list). "Gedeelde recepten ›" opens the shared recipes.

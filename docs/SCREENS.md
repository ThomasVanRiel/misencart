# Screens

What each screen does, as built. UI copy is Dutch; screenshots are in [`screenshots/`](screenshots/) (made with `npm run screenshots` from a demo family).

## Visual style

- Fonts: **Gloock** for page titles (h1), **Inter** 400/500/600 for everything else, section headings included.
- Colours: ground `#F6F7F5`, surface `#FFFFFF`, ink `#1B1F1D`, muted text `#5E6662`, borders `#E6E9E6` / `#D5DAD6`, primary green `#2F7D4F` (dark `#21603B`, tint `#EEF5F0`), warning orange `#9A4414` (tint `#FBEFE6`, border `#EBCDB8`). Components use the tokens in `src/app.css` only.
- Accent: green unless the device picks another in Instellingen (_Kleur_: Groen, Petrol, Blauw, Pruim, Framboos) or the server sets `DEFAULT_ACCENT`. Each preset is green's tokens with the hue turned (same OKLCH lightness and chroma), so contrast stays at WCAG AA in both themes (`src/lib/accents.spec.ts` checks it). The colours sit in `src/app.css` under `:root[data-accent=…]`; the names, swatches and phone-bar colours in `src/lib/accents.ts`. "Green" in these docs means the accent.
- Dark mode ("Charcoal") follows the device unless _Weergave_ in Instellingen says _Licht_ or _Donker_ (per device). The phone's bar above the app takes the gingham band's colour (`theme-color`, pale or dark green; the installed app's manifest has the dark one, since it can't follow the theme). Charcoal: ground `#161514`, surface `#211F1D`, ink `#ECE9E6`, muted `#A5A09B`; green text turns lighter (`#7CCF9C`), green buttons keep `#2F7D4F` with white text.
- A slim gingham band (green checks, scalloped hem) runs along the top of Week, Lijst and Recepten; not in shop mode or on pushed pages.
- Radius 12–14 px for cards and inputs; touch targets ≥ 44 px (shop rows ≥ 58 px).
- Icons: simple stroke SVGs. Recipes and meals get a food icon over a soft colour dot, set slightly off-centre: 47 of them, mostly from [Lucide](https://lucide.dev) (ISC), plus pasta, saus, tomaat, aardappel, frietjes, champignon, paprika and ui drawn in the same style (`RecipeIcon.svelte`). The icon comes from the name (Dutch keywords, `src/lib/recipe-icons.ts`; in a compound the dish wins, so "tomatensaus" is a sauce) unless the family picked one. No emoji.
- Text contrast ≥ 4.5:1.
- Designed for 390×844. From 1100 px wide the app gets a top bar and a three-column week (see [Groot scherm](#groot-scherm)); other pages stay a single column with more room.

## Navigation

Bottom tab bar (a top bar on a large screen) on Week, Lijst and Recepten: three tabs (icon + label) plus a round green **+** that opens _Toevoegen_ as a bottom sheet from anywhere.

- The app opens on **Lijst**.
- A round button with the member's initial, top right, opens **Instellingen**.
- The Week tab shows an orange dot when meals are waiting to be checked.
- _In de winkel_ is full screen without tabs.
- Pushed pages (recipe, paste, check, settings pages) have a back link; the back gesture closes the top sheet first.
- **Swipes** (phone): left/right moves between Week, Lijst and Recepten (none past the ends); swiping up from the tab bar opens _Toevoegen_. Rows that swipe themselves, drag handles, sideways-scrolling areas, fields, open sheets and touches at the very screen edge (the system back gesture) keep their own gestures.
- **URLs are in the device's language**: `/recepten/12`, `/recipes/12`, `/recettes/12` (also _Wie ben je_, _Nakijken_, _Producten_, _Kaarten_, _Instellingen_, _Koppelingen_, _Welkom_ and _Gedeeld_; the table is `src/lib/paths.ts`). Every language's URL opens on every device, in that device's language, so a link shared from a phone in another language works as it is; the English ones from before keep working. `/login`, `/setup`, `/admin`, `/api`, `/mcp` and `/oauth` stay as they are, and so do recipe names in shared links.
- Bottom sheets close with their close button, a tap on the scrim, Escape, or by dragging them down (from the handle, or anywhere while the sheet is scrolled to the top and the on-screen keyboard is closed, so a pull down while typing scrolls instead of closing). Behind an open sheet the page doesn't pull-to-refresh. With the on-screen keyboard open, a sheet shrinks to the space above it (`client/keyboard.ts`), so the field and its results stay in view on iPhone and Android alike.

## Lijst

<img src="screenshots/list.png" alt="Lijst" width="240" align="right">
<img src="screenshots/entry.png" alt="An entry: amount and category" width="240" align="right">

- Tabs: "Wekelijks · 22" / "Grote inkoop · 3". Each list is shown in the walking order of the shop it's in.
- Banner when meals wait for checking: "Tom voegde Lasagne toe · nog 14 ingrediënten na te kijken · Nakijken ›".
- Add bar ("Product of recept toevoegen…") opens the add sheet.
- "Vaste producten die nog niet op de lijst staan": dashed chips (+ Bananen). One tap adds it with its usual amount.
- "Nieuw · krijgt een plek bij je volgende ronde": products without a learned position.
- "In de volgorde van je ronde": everything else, with small gaps where you usually pause. Each row: name, amount, source ("Kipcurry, Tacos", "Door Lies, Tom · ma niet gekocht: uitverkocht"), and on the right a small badge with the product's category (11 px, the category's colour as a pale tint; none when it has no category). Badges never group or reorder the list, and shop mode doesn't show them.
- Under the list, in small grey text: "Nog niets uit Zuivel of Brood" for categories usually bought on this list with nothing on it now (see DATA_MODEL.md, "Missing categories").
- Tap the circle to tick, the name to edit: amount, _Afvinken_, _Van de lijst halen_, and _Categorie_, a sideways-scrolling row of chips (wrapped onto several lines with a mouse; the family's categories, _Geen_, _+ Nieuw_ to add one on the spot) that applies at once. Remove with the ✕ or by swiping left; undo toast. Undo toasts stack while they keep coming: after undoing the newest, the one before it shows again, so several quick removals can be undone one by one. Once the toast is gone, _Recent verwijderd (n)_ under the list (folded) keeps the last day's removals from that list, each with _Terugzetten_: it comes back as it was, with whoever added it. It hides a product that's on the list again or was bought.
- "Start met winkelen". If meals still need checking, it first asks: _Nakijken_ or _Toch winkelen_.

<br clear="right">

## Toevoegen (bottom sheet)

<img src="screenshots/add.png" alt="Toevoegen" width="240" align="right">

- Search field focused on open. Results update per keystroke; products and recipes are mixed and labelled PRODUCT / RECEPT.
- Forgiving: typos ("tomaaten"), subsequences ("kpdj" → Kippendijen), learned other names ("onions").
- The top result is highlighted; **Enter adds it** and clears the field for the next one; undo toast.
- Shows state: "Staat al op de lijst 1.100 g".
- Last option: '+ "tomaaten" als nieuw product aanmaken', with "Bedoel je Tomaten?" when close to an existing product.
- "melk, brood, eieren" adds three; a whole pasted list works too. Amounts: "2 tomaten", "600 g kip", "tomaten x2".
- Adding a recipe here sends its ingredients straight to the check screen (a one-off, not a planned meal). To plan it, add it from Week.
- Buttons: "Nieuw recept", "Recept plakken".

<br clear="right">

## Deze week

<img src="screenshots/week.png" alt="Deze week" width="240" align="right">

- Header: "Week 49 · 30 nov – 6 dec".
- Seven day rows, each with a round day badge (filled green for today). Tap the badge (it has a small + on its rim) to add a meal to that day; an empty day has a dashed badge and "+ Maaltijd toevoegen". Each meal shows its icon and title, an optional second line (the most urgent expiry, or a warning; its day reads "vr" within a week and "19 dec" further out), who added it (if not you), "9 ingr." or "nakijken", and a drag handle. Empty days: "+ Maaltijd toevoegen" (a recipe or free text such as "Pizza-avond").
- When every day from today to Sunday has a meal, the week runs on into next week under "Volgende week", one day at a time: there is always a free day to plan on (up to next Sunday). Empty days before today don't count. Meals planned further ahead stay visible: the week runs on up to the last one, with each later week under "Week n".
- Today's and past meals show **✓ / ✕** (made / not made); today's keep their drag handle too, so tonight's meal can still move to another day. Nothing moves automatically during the week.
- Drag a meal (long-press on a phone) to another day; meals on the same day stack.
- "Nog te maken": meals from last week that weren't marked.
- Expiry warning (orange) when a use-by date falls before the meal's day, with a suggestion card: "Tacos naar maandag? Dan is kippendijen nog goed. · Verplaatsen".
- Leftover card (green, only when there's no expiry card) once _Nakijken_ decided to buy a fresh product for a planned meal that another recipe also uses: "Nog tomaten over na Tacos? Tomatensoep met balletjes gebruikt dat ook. · Niet nu · Inplannen". _Inplannen_ puts it on the first free day after that meal; _Niet nu_ hides it on this device.
- "Al even niet gemaakt": chips with the reason: "6 wk", "9 wk · meestal om de 3 wk" (late against how often it's usually made) or "rond deze tijd" (made around this time last year). Tap to plan on the recipe's usual weekday when that's free this week, else on the first free day.
- "Houdbaar": products with a date that aren't tied to a meal.
- Primary button when something needs checking: "Lasagne: 14 nakijken".
- Tapping a meal opens its sheet: move to a day, Gepland / Gemaakt / Niet gemaakt, _Houdbaarheid_ (a date per ingredient, plus "+ Product met datum" for anything else this meal uses, also on a free-text meal: "Pizza-avond: mozzarella tot do"), _Recept openen_ and _Koken_ (the recipe in cooking mode), _Van het menu halen_.
- A free-text meal's sheet offers _Recept kiezen_ (one of your recipes; the meal keeps its day and who added it) and _Maak er een recept van_ (a new recipe with the meal's title, linked when saved). Its ingredients then wait on _Nakijken_ like any new meal.

<br clear="right">

## Ingrediënten nakijken

<img src="screenshots/check.png" alt="Ingrediënten nakijken" width="240" align="right">

- Subtitle: "1 maaltijd · samengevoegd tot 14 producten · 3 al op de lijst". Sub-recipes are expanded and scaled.
- **Te kopen**: ticked rows with product, merged amount and which meals ("Kipcurry, Tacos ×2").
- **Wellicht in huis**: unticked rows with the reason ("8 van de laatste 9 keer overgeslagen · 2 dagen geleden gekocht"), all of them shown.
- Optional recipe ingredients start unticked. Otherwise where a product starts is learned from these decisions.
- **Al op de lijst**: ticked adds the recipe's amount; unticked shares what's already there.
- Each group has _Alles_ / _Geen_ to tick or untick the whole group at once.
- Button: "7 producten op de lijst zetten". Every decision is logged and feeds "Wellicht in huis".

<br clear="right">

## In de winkel

<img src="screenshots/shop.png" alt="In de winkel" width="240" align="right">

- Header: back to Lijst, _Kaarten_, **+** (add without leaving), "nog 21 van 24", progress bar, "3 in de kar · 1 niet gekocht". The screen stays on (Wake Lock).
- The shop: a quiet "Andere winkel?" link while the list has one shop; once there are more, a chip with the shop's name ("📍 Delhaize ▾"). Either opens _In welke winkel?_: the shops (✓ on the current one, a pencil to rename), "+ Andere winkel" (name the shop you're in and, the first time, optionally your usual one; prefilled from your only loyalty card). Switching reorders what's left; ticks so far count for the new shop. A new shop borrows its order from your usual one.
- "Nog geen plek · vink aan waar je ze vindt" first; then the **whole list** in walking order, with gaps.
- Tap a row to tick: it stays in place, struck through. Tap again to untick.
- Swipe left → **Niet gekocht** (stays on the list), optional reason chips: Uitverkocht / Te duur / Niet nodig, plus Ongedaan.
- Ticking a product you dated before offers a date wheel and _Te gebruiken tot_ / _Ten minste houdbaar_, with _Geen datum_ and _Klaar_. Ignoring it is fine. Long-press any row to add a date anyway.
- Works offline: ticks queue on the phone with their real time and are sent when the signal is back.
- "Klaar met winkelen" ends the trip (it also ends after ~60 min without ticks). Unticked and not-bought items stay on the list.

<br clear="right">

<img src="screenshots/shop-expiry.png" alt="Optional date after ticking" width="240"> <img src="screenshots/shop-shops.png" alt="In welke winkel? Each shop has its own walking order" width="240">

## Klaar met winkelen / Klantenkaarten

<img src="screenshots/card.png" alt="Klaar met winkelen" width="240" align="right">

- After a trip: "4 producten gekocht. Toon je kaart aan de kassa." and the family's loyalty cards as barcodes.
- When the order you ticked fits another shop much better: "**Was je in Delhaize?** De volgorde waarin je afvinkte, past beter bij die winkel." with _Ja_ / _Nee_, asked once. _Ja_ moves the trip and relearns both shops.
- A card linked to another shop than the trip's is folded ("Delhaize Plus tonen"); showing it moves the trip to that shop (toast with _Ongedaan_).
- _Bewerken_ / "+ Kaart toevoegen": name, number, format (EAN-13, Code 128 or QR) and, once shops have names, an optional _Winkel_. Also under Instellingen → Klantenkaarten and the _Kaarten_ link in shop mode.

<br clear="right">

## Recepten

<img src="screenshots/recipes.png" alt="Recepten" width="240" align="right">

- "Recept plakken", "Nieuw recept", "Gedeelde recepten ›", then the search box with a _Filters_ button beside it. The filters (Met ingrediënt: a product name or synonym, sub-recipes included; Tijd: at most 15–90 min; Sterren: at least 1–5 stars, unrated recipes drop out; _Wis filters_) stay folded away until that button is tapped; it reads "Filters · 1" and turns green while some are on. They filter as you type.
- _Sorteren_ in the same panel: Vaak gekozen (default), Naam (A–Z), Snelst klaar, Laatst gemaakt (adds "3 dagen geleden" / "nog niet gemaakt" to the tiles), Meeste sterren (unrated last). Remembered per device; not a filter, so _Wis filters_ leaves it.
- Tiles in two masonry columns (filled alternately, so the order still reads left to right; each tile is as tall as its name), tinted by the recipe icon's colour family: the icon with the family's stars to its right (only when rated), "9 ingrediënten · 35 min" and the name; "gedeeld" on recipes linked from another family.

<br clear="right">

## Recept

<img src="screenshots/recipe.png" alt="Recept" width="240" align="right">

Tapping a recipe opens it to read and cook from; _Bewerken_ opens the editor (below) over it, and back or _Bewaren_ returns here.

- "‹ Terug", _Bewerken_; the name with its icon, "1 u 30", "Gedeeld met iedereen", and what the week menu remembers: "3× gemaakt", "laatst 3 weken geleden", "meestal op vrijdag" (only with a clear habit), "op het menu: do 3/12".
- **Sterren**: five stars under the title; tap one to rate 1–5, tap the current one again to clear. Optional, also on linked recipes, never shared; used to sort and filter on Recepten.
- **Volgende keer**: the family's note ("Bechamel iets dikker…") with who wrote it and when, at the top; _Notitie aanpassen_ edits or clears it. Without a note, "Notitie voor de volgende keer" sits under the method, and in cooking mode ticking the last step asks "Klaar! Iets om te onthouden voor de volgende keer?". Optional, also on linked recipes, never shared. Tap the icon to pick another one, grouped (Gerechten, Pasta/granen/aardappelen, Groenten, Vlees/vis/ei, Sauzen en zuivel, Fruit en zoet), or _Automatisch_ (from the name); optional, also on linked recipes.
- _Koken_ (primary), _Op de lijst zetten_ (a one-off: opens Nakijken; going back from there, by the link or the back gesture, takes it off again, so nothing changes until you confirm) and _Op het menu zetten_ (a sheet with the next 14 days; the meal lands on that day and its ingredients wait on Nakijken like any planned meal; the toast offers _Nakijken_).
- **Porties** stepper: amounts follow for this screen only; the recipe keeps its own count ("Terug naar 6"). A recipe without a count gets ×½ … ×6.
- **Ingrediënten**, "Tik wat je klaarzet": tap a line to tick it off while you gather things. Sub-recipes are expanded in place with their factor ("×1,5" at 9 porties); the chevron folds one, ↗ opens it.
- **Bereiding**: the method as numbered steps, split from what was typed or pasted (numbered or bulleted lines, otherwise one step per line or per sentence). Sub-recipes' methods come first, each under its own name. Step numbers are large and faint in the heading font, their top level with the step's first line; tap one to mark the step done (a tick replaces it). Durations in a step ("5 min", "10-15 minuten", "1/2 uur", "1u30", "een kwartier", "3 minuutjes") are pills, no taller than the line, that start a timer.
- _Originele tekst_ (pasted recipes), "Gebruikt in: Lasagne", and _Opnieuw beginnen_ once something is ticked off.

<br clear="right">

<img src="screenshots/recipe-structured.png" alt="Gestructureerd" width="240" align="right">

**Gestructureerd** (only when an assistant structured the recipe): a switch next to _Bereiding_, **Zoals geschreven · Gestructureerd**, changes the whole page; the device setting picks the default, and a recipe changed since it was structured opens as written ("Deze structuur hoort bij een oudere versie van het recept" in the structured view).

- Ingredients grouped per part ("Bolognese", "Afwerken", "Overige"), with the prep in italics ("fijn gesneden"). Ticks are shared with the written view.
- **Tijdlijn**, folded to "Tijdlijn · ± 2 u 28" until tapped: one row per part, solid bars for work and dashed bars for waiting, planned for one cook (waits overlap, work doesn't). The estimate also shows in the header when the recipe has no time.
- Steps per part; sub-recipe parts come from their own structure or written method. Under each step: its duration, as a timer pill on a waiting step and as a plain estimate ("± 5 min") on a step of work, and chips for what it uses ("2 Uien · fijn gesneden"; the amount only at its first mention, sub-recipes dashed). Waiting steps start with _Wachten_; under a wait of 5 min or more, **Intussen** names the first step you can do meanwhile ("Bechamel: Smelt de boter…"), tap to go there.

<br clear="right">

<img src="screenshots/recipe-cook.png" alt="Koken" width="240" align="right">

**Koken** keeps the screen on ("Scherm blijft aan"), shows larger text, highlights the first step that isn't done and scrolls to the next one when you tick it. _Klaar met koken_ goes back to reading.

**Timers** stack in a bar at the bottom: "Bolognese · stap 2 · 0:59:12", × to stop. When one ends the phone vibrates, beeps and the row turns orange with "Klaar!". What's ticked off, the servings and running timers are kept in this browser tab only (they survive a reload); nothing is logged or shared.

<br clear="right">

## Recept bewerken

<img src="screenshots/recipe-edit.png" alt="Recept bewerken" width="240" align="right">

- "‹ Terug" (back to the recipe without saving), _Bewaren_.
- Name; servings stepper and optional time in minutes.
- Ingredient rows: amount, product, **optioneel** switch, remove. "+ Ingrediënt toevoegen · typ "2 uien"" uses the same fuzzy add; recipes show up too and become sub-recipe rows with a factor (×1, ×½) instead of an amount. Loops are refused.
- "Bereiding & originele tekst" opens the instructions and the pasted original.
- **Delen met iedereen** with an explanation, an optional "Naam bij het recept" (pre-filled with the member's name) and, once shared, "Bekijk op de receptenpagina ›".
- "Gebruikt in: Lasagne" when other recipes use this one. "Recept verwijderen" archives it (history is kept).
- A linked recipe (shared by another family) has no _Bewerken_: the recipe screen shows "Gedeeld door Lies · Volgt het origineel", with _Eigen kopie maken_ and _Uit mijn recepten halen_ at the bottom.

<br clear="right">

## Recept plakken

<img src="screenshots/import.png" alt="Recept plakken" width="240" align="right">

- Paste a recipe (usually English) and tap _Omzetten_. Schema.org JSON-LD is used when present.
- One row per ingredient: the original line in grey italics, the matched product and amount, and a status: **Bekend** / **Nieuw** / **Kies** (choice chips, e.g. Uien or "Rode uien (nieuw)"). Tap a row to change it.
- A Dutch family gets the pasted names translated with a built-in English→Dutch dictionary; only when an AI endpoint is configured are unknown names sent there (also for a French family). An English family keeps the names as pasted.
- "Recept bewaren · 8 ingrediënten". Confirmed English names become other names of your products; the original text is kept.

<br clear="right">

## Gedeelde recepten (`/public`)

<img src="screenshots/public.png" alt="Gedeelde recepten" width="240" align="right">

- Works without signing in, so the link can be shared. Gingham band on top like the tabs; "‹ Recepten" and the account button only when signed in.
- The same search box and _Filters_ button as Recepten (a plain GET form). The folded card holds Met ingrediënt, Door (authors), Tijd and the buttons _Wis filters_ (when filtered) and _Filteren_; a link with filters on opens with the card shown.
- The same tiles as Recepten, with the author's icon and colour: "7 ingrediënten · 1 u · door Lies" and the name. Never the family's name.
- Detail: the same viewer as the family's recipes (Recept, above): the author's icon, "door Lies", servings, sub-recipes expanded, steps with timers and _Koken_, also without signing in (progress kept in the tab). Signed in: _Op de lijst zetten_ (links it, plans it, opens Nakijken; going back from there takes the meal off again, the recipe stays in your recipes), _Op het menu zetten_ (links it, plans it on a day) and _Toevoegen aan mijn recepten_ (or _Openen bij mijn recepten_). Signed out: a note to sign in. For everyone: _Link delen_ (the phone's share sheet, else copied, since the installed app shows no address bar).
- URL: `/public/<name-in-kebab-case>`, or `/gedeeld/…` / `/partage/…` (`/gedeeld/pasta-pesto`; the share link is in the sharer's language; a clash gets the author's name, then a number). Old links (a slug from before a rename, or `/public/<id>`) redirect.

<br clear="right">

## Groot scherm

<img src="screenshots/desktop-week.png" alt="Week on a large screen: library, week and list side by side">

From 1100 px wide (a laptop or a tablet in landscape). The phone stays the reference: every action here also exists on the phone.

- **Top bar** instead of the tab bar: _Week_ (with the orange dot), _Lijst · n_, _Recepten_, _Producten opruimen_, the shortcut hint and a green _Toevoegen_ button that opens the add sheet.
- **Week** becomes three columns:
  - _Recepten & producten_ (left): a search field ("Zoek of typ “melk, brood, eieren”") and the library: _Al even niet gemaakt_, recipes and _Vaak gekocht_ (or the matches while typing). Drag a recipe onto a day to plan it, or onto the list to check its ingredients right away (a one-off, like adding a recipe from _Toevoegen_); drag a product onto the list. The **+** on a row does it without dragging: a recipe goes on the first free day, a product on the list. **Enter** in the search field adds like the add sheet (the top product, a new one, or every line of a pasted list).
  - The week itself (middle), unchanged; a day you drag over shows "Laat … hier los".
  - The live list (right), the same as the Lijst tab, with the list tabs and _Start met winkelen_.
  - The library and the list stay in view while the week scrolls.
- **Nakijken** opens as a side panel on the right instead of a page (from the week, the list banner, a toast or `k`), so the week stays visible; the URL doesn't change. _Sluiten_ or Escape closes it; after _… op de lijst zetten_ it closes by itself.

<img src="screenshots/desktop-check.png" alt="The check screen as a side panel next to the week">

**Sneltoetsen** (any screen with a keyboard, not while typing): `/` search (the library on Week, else _Toevoegen_), `t` _Toevoegen_, `w` Week, `l` Lijst, `r` Recepten, `k` _Nakijken_, `Esc` close, `?` this list. The header's "/ zoeken · ? sneltoetsen" opens the list too.

## Instellingen

- "Dit toestel · Je bent Lies · Wijzigen" _Taal_: Nederlands / English / Français (a cookie on this device; without one the server's `DEFAULT_LANGUAGE`: Dutch unless set, `auto` for the browser's language; switching reloads the page), and _Weergave_: Automatisch / Licht / Donker (kept on this device; applied before the page paints, so no flash); _Kleur_: five round swatches (Groen, Petrol, Blauw, Pruim, Framboos), also per device and applied before the first paint; picking the server's `DEFAULT_ACCENT` forgets the device's pick; _Bereiding gestructureerd tonen_ (a switch, per device: recipes with a structure open on _Gestructureerd_); the family's name.
- Links: **Producten opruimen**, **Categorieën**, **Klantenkaarten**, **Koppelingen**.
- "Afmelden op dit toestel".

## Producten opruimen

<img src="screenshots/products.png" alt="Producten opruimen" width="240" align="right">

- "Mogelijk dubbel": likely duplicates with _Samenvoegen_ / _Niet dubbel_. Merging keeps the most used name, the other stays findable as an other name, and the history of both counts on.
- Search and every product with how it's used ("5× toegevoegd · in 1 recept · op de lijst").
- A product row shows its category badge. A product opens a sheet: name, _Categorie_ (the same chips as on the list), _Andere namen_ (add/remove), _Is hetzelfde als…_ (merge), _Plek in de winkel_ per list (in the shop that list is in) with _Eerder_ / _Later_, _Product verwijderen_ (not while it's on the list or in a recipe).

<br clear="right">

## Categorieën

<img src="screenshots/categories.png" alt="Categorieën" width="240" align="right">

- The family's categories as their badges, with how many products are in each. A family starts with eleven (_Groenten & fruit_ … _Huishouden_); new products get one from their name.
- Tap one to edit in place: _Naam_ with _Bewaren_, _Kleur_ (eleven round swatches), _Categorie verwijderen_ (after a confirm; its products go back to a category from their name, or none).
- _Nieuwe categorie_: a name and _Toevoegen_; it gets the least used colour.
- A note that a connected assistant can sort all products at once, and changes what the family picked only after they agree.

<br clear="right">

## Koppelingen

<img src="screenshots/connections.png" alt="Koppelingen" width="240" align="right">

- What a connection does, and "Eerlijk is eerlijk": what an assistant reads goes to whoever runs it; assistants never put a meal's ingredients on the list.
- _Aanmelden vanuit de assistent_: the MCP address with _Kopiëren_, for assistants that sign in through the browser (OAuth). They land on the approval page and then show up under active connections.
- Active connections: name, who it acts as, what it may do, last used, _Intrekken_. Keys made here and OAuth approvals look the same.
- _Koppeling met sleutel_, for anything that asks for a key (an MCP client without sign-in, Home Assistant, a dashboard, a script): _Naam_, _Handelt als_ (a member), _Mag_ (Alleen lezen / Lezen en toevoegen / Alles), _Koppeling maken_. The key is shown once, with the ready-made `api-key: …` header and the three addresses (`/mcp`, `/api/add`, `/api/summary`). No client-specific commands: the screen doesn't favour one assistant.
- `/oauth/authorize` (claude.ai and other browser sign-ins) shows the same choices and _Toestaan_ / _Weigeren_. See [ASSISTANTS.md](ASSISTANTS.md).

<br clear="right">

## Signing in

- `/login`: "Naam van je gezin" and "Gezinscode". Wrong codes are rate-limited per IP.
- `/who` ("Wie ben je?"): pick a name or add yourself. Once per phone.
- `/setup`: the first family on a fresh server (with the setup code from the server log), or a family invited with a one-time link: family name, family code (twice), your name. An invitation link first shows the welcome content below, with "Maak je gezin aan" jumping to the form; only submitting the form uses up the invitation.
- `/welcome` ("Wat is MiseEnCart?", linked from `/login`, no session needed): what the app is, for people without a family yet. Plan the week (no AI), how it learns (regulars, shop mode, recipes), the optional assistant with an example chat, and how to put the app on the home screen on iOS and Android. Ends with "Vraag een uitnodiging aan wie je deze pagina stuurde": there is no open sign-up. Its screenshots live in `static/welcome/` and are rewritten by `npm run screenshots`.

<img src="screenshots/welcome.png" alt="The welcome page" width="260">

## Beheer (`/admin`)

Only for whoever runs the server; its own password, not linked from the family app.

- Families with members and since when: rename, _Nieuwe gezinscode_ (signs out their phones), disable / enable.
- _Uitnodiging maken_: a one-time link, valid 14 days; open invites can be revoked.
- Shared recipes on the server, with a way to remove one.

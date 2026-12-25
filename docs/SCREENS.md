# Screens

What each screen does, as built. UI copy is quoted in English (the reference language; Dutch and French follow it); screenshots are in [`screenshots/`](screenshots/) (made with `npm run screenshots` from an English demo family).

## Visual style

- Fonts: **Gloock** for page titles (h1), **Inter** 400/500/600 for everything else, section headings included.
- Colours: ground `#F6F7F5`, surface `#FFFFFF`, ink `#1B1F1D`, muted text `#5E6662`, borders `#E6E9E6` / `#D5DAD6`, primary green `#2F7D4F` (dark `#21603B`, tint `#EEF5F0`), warning orange `#9A4414` (tint `#FBEFE6`, border `#EBCDB8`). Components use the tokens in `src/app.css` only.
- Accent: green unless the device picks another in Settings (_Colour_: Green, Teal, Blue, Plum, Berry) or the server sets `DEFAULT_ACCENT`. Each preset is green's tokens with the hue turned (same OKLCH lightness and chroma), so contrast stays at WCAG AA in both themes (`src/lib/accents.spec.ts` checks it). The colours sit in `src/app.css` under `:root[data-accent=…]`; the names, swatches and phone-bar colours in `src/lib/accents.ts`. "Green" in these docs means the accent.
- Dark mode ("Charcoal") follows the device unless _Appearance_ in Settings says _Light_ or _Dark_ (per device). The phone's bar above the app takes the gingham band's colour (`theme-color`, pale or dark green; the installed app's manifest has the dark one, since it can't follow the theme). Charcoal: ground `#161514`, surface `#211F1D`, ink `#ECE9E6`, muted `#A5A09B`; green text turns lighter (`#7CCF9C`), green buttons keep `#2F7D4F` with white text.
- A slim gingham band (green checks, scalloped hem) runs along the top of Week, List and Recipes; not in shop mode or on pushed pages.
- Radius 12–14 px for cards and inputs; touch targets ≥ 44 px (shop rows ≥ 58 px).
- Icons: simple stroke SVGs. Recipes and meals get a food icon over a soft colour dot, set slightly off-centre: 47 of them, mostly from [Lucide](https://lucide.dev) (ISC), plus pasta, sauce, tomato, potato, fries, mushroom, pepper and onion drawn in the same style (`RecipeIcon.svelte`). The icon comes from the name (Dutch and English keywords, `src/lib/recipe-icons.ts`; a kind of dish wins, in a Dutch compound or as a word of its own, so "tomatensaus" and "Tomato soup" aren't tomatoes) unless the family picked one. No emoji.
- Text contrast ≥ 4.5:1.
- Designed for 390×844. From 1100 px wide the app gets a top bar and a three-column week (see [Large screen](#large-screen)); other pages stay a single column with more room.

## Navigation

Bottom tab bar (a top bar on a large screen) on Week, List and Recipes: three tabs (icon + label) plus a round green **+** that opens _Add_ as a bottom sheet from anywhere.

- The app opens on **List**.
- A round button with the member's initial, top right, opens **Settings**.
- The Week tab shows an orange dot when meals are waiting to be checked.
- _In the shop_ is full screen without tabs.
- Pushed pages (recipe, paste, check, settings pages) have a back link; the back gesture closes the top sheet first.
- **Swipes** (phone): left/right moves between Week, List and Recipes (none past the ends); swiping up from the tab bar opens _Add_. Rows that swipe themselves, drag handles, sideways-scrolling areas, fields, open sheets and touches at the very screen edge (the system back gesture) keep their own gestures.
- **URLs are in the device's language**: `/recepten/12`, `/recipes/12`, `/recettes/12` (also _Who are you_, _Check_, _Products_, _Cards_, _Settings_, _Connections_, _Welcome_ and _Shared_; the table is `src/lib/paths.ts`). Every language's URL opens on every device, in that device's language, so a link shared from a phone in another language works as it is; the English ones are also the route names. `/login`, `/setup`, `/admin`, `/api`, `/mcp` and `/oauth` stay as they are, and so do recipe names in shared links.
- Bottom sheets close with their close button, a tap on the scrim, Escape, or by dragging them down (from the handle, or anywhere while the sheet is scrolled to the top and the on-screen keyboard is closed, so a pull down while typing scrolls instead of closing). Behind an open sheet the page doesn't pull-to-refresh. With the on-screen keyboard open, a sheet shrinks to the space above it (`client/keyboard.ts`), so the field and its results stay in view on iPhone and Android alike.

## List

<img src="screenshots/list.png" alt="List" width="240" align="right">
<img src="screenshots/entry.png" alt="An entry: amount and category" width="240" align="right">

- Tabs: "Weekly · 25" / "Big shop · 3". Each list is grouped by category, in the family's category order (as on Categories), alphabetical within a group; products without a category come last under "Other". Shop mode keeps the walking order.
- Order, at the right above the list: _By category_ (default) or _Last added_: one list, newest first, with the category as a badge on each row. Adding more of a product that's already on the list counts as adding it. Remembered per device, for both lists.
- Banner when meals wait for checking: "Bob added Lasagne · 14 ingredients left to check · Check ›".
- Add bar ("Add a product or recipe…") opens the add sheet.
- "Regulars not on the list yet": dashed chips (+ Bananas). One tap adds it, without an amount.
- Each group has a small heading with the category's colour and name ("■ Dairy"); rows show name, amount and source ("Chicken curry, Tacos", "By Alice, Bob · Mon not bought: sold out"), without a category badge since the heading says it. Empty categories don't show.
- Under the list, in small grey text: "Nothing yet from Dairy or Bread" for categories usually bought on this list with nothing on it now (see DATA_MODEL.md, "Missing categories").
- Tap the circle to tick, the name to edit: amount, _Tick off_, _Remove from the list_, and _Category_, a sideways-scrolling row of chips (wrapped onto several lines with a mouse; the family's categories, _None_, _+ New_ to add one on the spot) that applies at once. Remove with the ✕ or by swiping left; undo toast. Undo toasts stack while they keep coming: after undoing the newest, the one before it shows again, so several quick removals can be undone one by one. Once the toast is gone, _Recently removed (n)_ under the list (folded) keeps the last day's removals from that list, each with _Put back_: it comes back as it was, with whoever added it. It hides a product that's on the list again or was bought.
- "Start shopping". If meals still need checking, it first asks: _Check_ or _Shop anyway_.

<br clear="right">

## Add (bottom sheet)

<img src="screenshots/add.png" alt="Add" width="240" align="right">

- Search field focused on open. Results update per keystroke; products and recipes are mixed and labelled PRODUCT / RECIPE.
- Forgiving: typos ("chiken" → Chicken thighs), subsequences ("kpdj" → Kippendijen), learned other names ("uien" for Onions).
- The top result is highlighted; **Enter adds it** and clears the field for the next one; undo toast.
- Shows state: "Already on the list 1100 g".
- Right under the top result (so the phone keyboard doesn't hide it): '+ Create "chiken" as a new product', with "Did you mean Chicken thighs?" when close to an existing product.
- "milk, bread, eggs" adds three; a whole pasted list works too. Amounts: "2 tomatoes", "600 g chicken", "tomatoes x2" (and the Dutch and French words, on every device).
- Adding a recipe here first asks for a day on the menu (the same sheet as _Put on the menu_ on a recipe: the next 14 days, free days green), with _No day, just check the ingredients_ under the days. Either way the check screen opens right away: with a day the meal is on the week that day, without one it's a one-off, not a planned meal.
- Buttons: "New recipe", "Paste a recipe".

<br clear="right">

## This week

<img src="screenshots/week.png" alt="This week" width="240" align="right">

- Header: "Week 50 · 7 Dec – 13 Dec".
- Seven day rows, each with a round day badge (filled green for today). Tap the badge (it has a small + on its rim) to add a meal to that day; an empty day has a dashed badge and "+ Add meal". Each meal shows its icon and title, an optional second line (the most urgent expiry, or a warning; its day reads "Fri" within a week and "19 Dec" further out), who added it (if not you), "9 ingr." or "to check", and a drag handle. Empty days: "+ Add meal" (a recipe or free text such as "Pizza night").
- When the last day shown (Sunday at first) has a meal, the week runs on into next week under "Next week", one day at a time, even if earlier days are still free: there is always a free day after the last meal to plan on (up to next Sunday). Meals planned further ahead stay visible: the week runs on up to the last one, with each later week under "Week n".
- A day can carry a **note** ("Grandma visits", "Christmas party") under its meals. _Note for this day_ in the _Add meal_ sheet starts one with whatever was typed there; tap a note to change or remove it. One note per day; a day with only a note is still free. A note next week shows that week up to its day; one further ahead waits until then.
<img src="screenshots/week-notes.png" alt="The family note under Use by: a heading, to-dos and a message" width="240" align="right">

- **Notes** (under _Use by_): one free note for the whole family, for what isn't on a day ("Who picks Friday's meal?", "Party on the 9th: still to plan"). It's a single box that shows and edits at once, with no edit button or preview. Lines are styled as they are typed: `# heading`, `**bold**`, `*italic*`, `~~struck~~`, `- ` and `1. ` lists, `- [ ] ` to-dos and links, with their marks kept but faint. Enter carries a list on, and Enter on an empty item ends it. A to-do ticks with a tap and is struck through. A link opens with a tap while the box isn't being typed in. While typing, a toolbar under the box offers bold, italic, heading, list and to-do. The note saves itself after a pause and when leaving the box; under it, who wrote it last and when. A change from another phone shows unless this one is typing.
- Today's and past meals show **✓ / ✕** (made / not made); today's keep their drag handle too, so tonight's meal can still move to another day. Nothing moves automatically during the week.
- Drag a meal (long-press on a phone) to another day; meals on the same day stack.
- "Still to make": meals from last week that weren't marked.
- Expiry warning (orange) when a use-by date falls before the meal's day, with a suggestion card: "Tacos to Monday? Then the chicken thighs are still good. · Move".
- Leftover card (green, only when there's no expiry card) once _Check ingredients_ decided to buy a fresh product for a planned meal that another recipe also uses: "Tomatoes left over after Tacos? Tomato soup with meatballs uses that too. · Not now · Plan it". _Plan it_ puts it on the first free day after that meal; _Not now_ hides it on this device.
- "Not made in a while": chips with the reason: "6 wk", "9 wk · usually every 3 wk" (late against how often it's usually made) or "this time of year" (made around this time last year). Tap to plan on the recipe's usual weekday when that's free this week, else on the first free day.
- "Use by": products with a date that aren't tied to a meal.
- Primary button when something needs checking: "Lasagne: check 14".
- Tapping a meal opens its sheet: at the top _Open recipe_ and _Cook_ (the recipe in cooking mode) for a recipe meal, then move to a day, Planned / Made / Not made, _Ingredients_ (a planned recipe meal: each product with the recipe's amount and **+ List**, which puts it on the weekly list with that amount and an undo toast, for something left off or forgotten at _Check ingredients_; "On the list" when it's there already), _Use-by dates_ (a date per ingredient, plus "+ Product with a date" for anything else this meal uses, also on a free-text meal: "Pizza night: mozzarella until Thu"), _Remove from the menu_.
- A free-text meal's sheet offers _Choose recipe_ (one of your recipes; the meal keeps its day and who added it) and _Make it a recipe_ (a new recipe with the meal's title, linked when saved). Its ingredients then wait on _Check ingredients_ like any new meal.

<br clear="right">

## Check ingredients

<img src="screenshots/check.png" alt="Check ingredients" width="240" align="right">

- Subtitle: "1 meal · combined into 14 products · 3 already on the list". Sub-recipes are expanded and scaled.
- **To buy**: ticked rows with product, merged amount and which meals ("Chicken curry, Tacos ×2").
- **Probably at home**: unticked rows with the reason ("Skipped 8 of the last 9 times · bought 2 days ago"), all of them shown.
- Optional recipe ingredients start unticked. Otherwise where a product starts is learned from these decisions.
- **Already on the list**: ticked adds the recipe's amount; unticked shares what's already there.
- Each group has _All_ / _None_ to tick or untick the whole group at once.
- Button: "Put 7 products on the list". Every decision is logged and feeds "Probably at home".

<br clear="right">

## In the shop

<img src="screenshots/shop.png" alt="In the shop" width="240" align="right">

- Header: back to List, _Cards_, **+** (add without leaving), "22 of 25 left", progress bar, "3 in the cart · 1 not bought". The screen stays on (Wake Lock).
- The shop: a quiet "Different shop?" link while the list has one shop; once there are more, a chip with the shop's name ("📍 Supermarket ▾"). Either opens _Which shop?_: the shops (✓ on the current one, a pencil to rename), "+ Different shop" (name the shop you're in and, the first time, optionally your usual one; prefilled from your only loyalty card). Switching reorders what's left; ticks so far count for the new shop. A new shop borrows its order from your usual one.
- "No place yet · tick them where you find them" first; then the **whole list** in walking order, with gaps.
- Tap a row to tick: it stays in place, struck through. Tap again to untick.
- Swipe left → **Not bought** (stays on the list), optional reason chips: Sold out / Too expensive / Not needed, plus Undo.
- Ticking a product you dated before offers a date wheel and _Use by_ / _Best before_, with _No date_ and _Done_. Ignoring it is fine. Long-press any row to add a date anyway.
- Works offline: ticks queue on the phone with their real time and are sent when the signal is back.
- "Done shopping" ends the trip (it also ends after ~60 min without ticks). Unticked and not-bought items stay on the list.

<br clear="right">

<img src="screenshots/shop-expiry.png" alt="Optional date after ticking" width="240"> <img src="screenshots/shop-shops.png" alt="Which shop? Each shop has its own walking order" width="240">

## Done shopping / Loyalty cards

<img src="screenshots/card.png" alt="Done shopping" width="240" align="right">

- After a trip: "4 products bought. Show your card at the till." and the family's loyalty cards as barcodes.
- When the order you ticked fits another shop much better: "**Were you in Wholesaler?** The order you ticked things off fits that shop better." with _Yes_ / _No_, asked once. _Yes_ moves the trip and relearns both shops.
- A card linked to another shop than the trip's is folded ("Show Wholesaler card"); showing it moves the trip to that shop (toast with _Undo_).
- _Edit_ / "+ Add card": name, number, format (EAN-13, Code 128 or QR) and, once shops have names, an optional _Shop_. Also under Settings → Loyalty cards and the _Cards_ link in shop mode.

<br clear="right">

## Recipes

<img src="screenshots/recipes.png" alt="Recipes" width="240" align="right">

- "Paste a recipe", "New recipe", "Shared recipes ›", then the search box with a _Filters_ button beside it. The filters (With ingredient: a product name or synonym, sub-recipes included; Time: at most 15–90 min; Stars: at least 1–5 stars, unrated recipes drop out; _Clear filters_) stay folded away until that button is tapped; it reads "Filters · 1" and turns green while some are on. They filter as you type.
- _Sort_ in the same panel: Often picked (default), Name (A–Z), Quickest first, Last made (adds "3 days ago" / "not made yet" to the tiles), Most stars (unrated last). Remembered per device; not a filter, so _Clear filters_ leaves it.
- Tiles in two masonry columns (filled alternately, so the order still reads left to right; each tile is as tall as its name), tinted by the recipe icon's colour family: the icon with the family's stars to its right (only when rated), "9 ingredients · 35 min" and the name; "shared" on recipes linked from another family.

<br clear="right">

## Recipe

<img src="screenshots/recipe.png" alt="Recipe" width="240" align="right">

Tapping a recipe opens it to read and cook from; _Edit_ opens the editor (below) over it, and back or _Save_ returns here.

- "‹ Back", the share icon (only once shared, or on a linked recipe: the public page's link through the phone's share sheet, else copied), _Edit_; the name with its icon, "1 h 30", "Shared with everyone", and what the week menu remembers: "made 3×", "last made 3 weeks ago", "usually on Friday" (only with a clear habit), "on the menu: Thu 3/12".
- **Sterren**: five stars under the title; tap one to rate 1–5, tap the current one again to clear. Optional, also on linked recipes, never shared; used to sort and filter on Recipes.
- **Next time**: the family's note ("Make the bechamel a bit thicker…") with who wrote it and when, at the top; _Edit note_ edits or clears it. Without a note, "Note for next time" sits under the method, and in cooking mode ticking the last step asks "Done! Anything to remember for next time?". Optional, also on linked recipes, never shared. Tap the icon to pick another one, grouped (Dishes, Pasta/grains/potatoes, Vegetables, Meat/fish/egg, Sauces and dairy, Fruit and sweet), or _Automatic_ (from the name); optional, also on linked recipes.
- _Cook_ (primary), _Put on the list_ (a one-off: opens Check ingredients; going back from there, by the link or the back gesture, takes it off again, so nothing changes until you confirm) and _Put on the menu_ (a sheet with the next 14 days; free days are green, days that already have a meal are grey with a dot and can still be picked, since meals stack; the meal lands on that day and its ingredients wait on Check ingredients like any planned meal; the toast offers _Check_).
- **Servings** stepper: amounts follow for this screen only; the recipe keeps its own count ("Back to 6"). A recipe without a count gets ×½ … ×6.
- **Ingredients**, "Tap what you set out": tap a line to tick it off while you gather things. Sub-recipes are expanded in place with their factor ("×1.5" at 9 servings); the chevron folds one, ↗ opens it.
- **Method**: the method as numbered steps, split from what was typed or pasted (numbered or bulleted lines, otherwise one step per line or per sentence). Sub-recipes' methods come first, each under its own name. Step numbers are large and faint in the heading font, their top level with the step's first line; tap one to mark the step done (a tick replaces it). Durations in a step ("5 min", "10-15 minutes", "an hour", "1/2 uur", "1u30", "een kwartier", in every language) are pills, no taller than the line, that start a timer.
- **Photo** of the result, under the stars, when the family added one (hidden while cooking). Without a photo there is no placeholder: only _Add a photo of the result_ at the end of the page, which opens the camera or the photo library. With one: _Change photo_ and _Remove photo_. The photo shows right away while it uploads; one that fails to load (offline) is left out rather than shown broken. Optional, also on linked recipes, never shared.
- _Original text_ (pasted recipes), "Used in: Lasagne", and _Start over_ once something is ticked off.
- **Sharing** at the end, without opening the editor: _Share with everyone_ (asks first, with the same explanation as the editor; the name on the recipe is the one it was shared with before, else the member's), or once shared _Stop sharing_ (asks first; families who added it keep their own copy); the link itself is the share icon at the top.

<br clear="right">

<img src="screenshots/recipe-structured.png" alt="Structured" width="240" align="right">

**Structured** (only when an assistant structured the recipe): a switch next to _Method_, **As written · Structured**, changes the whole page; the device setting picks the default, and a recipe changed since it was structured opens as written ("This structure belongs to an older version of the recipe" in the structured view).

- Ingredients grouped per part ("Bolognese", "Finish", "Other"), with the prep in italics ("finely chopped"). Ticks are shared with the written view.
- **Timeline**, folded to "Timeline · ± 2 h 28" until tapped: one row per part, solid bars for work and dashed bars for waiting, planned for one cook (waits overlap, work doesn't). The estimate also shows in the header when the recipe has no time.
- Steps per part; sub-recipe parts come from their own structure or written method. Under each step: its duration, as a timer pill on a waiting step and as a plain estimate ("± 5 min") on a step of work, and chips for what it uses ("2 Onions · finely chopped"; the amount only at its first mention, sub-recipes dashed). Waiting steps start with _Waiting_; under a wait of 5 min or more, **Meanwhile** names the first step you can do meanwhile ("Bechamel: Melt the butter…"), tap to go there.

<br clear="right">

<img src="screenshots/recipe-cook.png" alt="Cook" width="240" align="right">

**Cook** keeps the screen on ("Screen stays on"), shows larger text, highlights the first step that isn't done and scrolls to the next one when you tick it. _Done cooking_ goes back to reading.

**Timers** stack in a bar at the bottom: "Bolognese · step 2 · 0:59:12", × to stop. When one ends the phone vibrates, beeps and the row turns orange with "Done!". What's ticked off, the servings and running timers are kept in this browser tab only (they survive a reload); nothing is logged or shared.

<br clear="right">

## Edit recipe

<img src="screenshots/recipe-edit.png" alt="Edit recipe" width="240" align="right">

- "‹ Back" (back to the recipe without saving), _Save_.
- Name; servings stepper and optional time in minutes.
- Ingredient rows: amount, product, **optional** switch, remove. "+ Add ingredient · type "2 onions"" uses the same fuzzy add; recipes show up too and become sub-recipe rows with a factor (×1, ×½) instead of an amount. Loops are refused.
- "Method & original text" opens the instructions and the pasted original.
- **Share with everyone** with an explanation, an optional "Name on the recipe" (pre-filled with the member's name) and, once shared, "View on the recipes page ›".
- "Used in: Lasagne" when other recipes use this one. "Delete recipe" archives it (history is kept).
- A linked recipe (shared by another family) has no _Edit_: the recipe screen shows "Shared by Grandma Rose · Follows the original", with _Make my own copy_ and _Remove from my recipes_ at the bottom.

<br clear="right">

## Paste a recipe

<img src="screenshots/import.png" alt="Paste a recipe" width="240" align="right">

- Paste a recipe (English, Dutch or French) and tap _Convert_. Schema.org JSON-LD is used when present.
- One row per ingredient: the original line in grey italics, the matched product and amount, and a status: **Known** / **New** / **Choose** (choice chips, e.g. Tortillas or "Flour tortillas (new)"). Plurals match ("1 lime" is Limes). Tap a row to change it.
- A Dutch family gets the pasted names translated with a built-in English→Dutch dictionary; only when an AI endpoint is configured are unknown names sent there (also for a French family). An English family keeps the names as pasted.
- "Save recipe · 8 ingredients". Confirmed pasted names become other names of your products; the original text is kept.

<br clear="right">

## Shared recipes (`/public`)

<img src="screenshots/public.png" alt="Shared recipes" width="240" align="right">

- Works without signing in, so the link can be shared. Gingham band on top like the tabs; "‹ Recipes" and the account button only when signed in.
- The same search box and _Filters_ button as Recipes (a plain GET form). The folded card holds With ingredient, By (authors), Time and the buttons _Clear filters_ (when filtered) and _Filter_; a link with filters on opens with the card shown.
- The same tiles as Recipes, with the author's icon and colour: "7 ingredients · 1 h · by Alice" and the name. Never the family's name.
- Detail: the same viewer as the family's recipes (Recipe, above): the author's icon, "by Alice", servings, sub-recipes expanded, steps with timers and _Cook_, also without signing in (progress kept in the tab). Signed in: _Put on the list_ (links it, plans it, opens Check ingredients; going back from there takes the meal off again, the recipe stays in your recipes), _Put on the menu_ (links it, plans it on a day) and _Add to my recipes_ (or _Open in my recipes_; for a recipe your family shares also _Stop sharing_, which asks first and returns to the list). Signed out: a note to sign in. For everyone: the share icon at the top right (the phone's share sheet, else copied, since the installed app shows no address bar).
- URL: `/public/<name-in-kebab-case>`, or `/gedeeld/…` / `/partage/…` (`/gedeeld/pasta-pesto`; the share link is in the sharer's language; a clash gets the author's name, then a number). Old links (a slug from before a rename, or `/public/<id>`) redirect. A recipe that is no longer shared (or never was) goes to the list with “Recipe not found”, also when going back to it.

<br clear="right">

## Large screen

<img src="screenshots/desktop-week.png" alt="Week on a large screen: library, week and list side by side">

From 1100 px wide (a laptop or a tablet in landscape). The phone stays the reference: every action here also exists on the phone.

- **Top bar** instead of the tab bar: _Week_ (with the orange dot), _List · n_, _Recipes_, _Tidy up products_, the shortcut hint and a green _Add_ button that opens the add sheet.
- **Week** becomes three columns:
  - _Recipes & products_ (left): a search field ("Search or type “milk, bread, eggs”") and the library: _Not made in a while_, recipes and _Often bought_ (or the matches while typing). Drag a recipe onto a day to plan it, or onto the list to check its ingredients right away (a one-off, like adding a recipe from _Add_); drag a product onto the list. The **+** on a row does it without dragging: a recipe goes on the first free day, a product on the list. **Enter** in the search field adds like the add sheet (the top product, a new one, or every line of a pasted list).
  - The week itself (middle), unchanged; a day you drag over shows "Drop … here".
  - The live list (right), the same as the List tab, with the list tabs and _Start shopping_.
  - The library and the list stay in view while the week scrolls.
- **Check ingredients** opens as a side panel on the right instead of a page (from the week, the list banner, a toast or `k`), so the week stays visible; the URL doesn't change. _Close_ or Escape closes it; after _Put … on the list_ it closes by itself.

<img src="screenshots/desktop-check.png" alt="The check screen as a side panel next to the week">

**Keyboard shortcuts** (any screen with a keyboard, not while typing): `/` search (the library on Week, else _Add_), `t` _Add_, `w` Week, `l` List, `r` Recipes, `k` _Check ingredients_, `Esc` close, `?` this list. The header's "/ search · ? shortcuts" opens the list too.

## Settings

- "This device · You are Alice · Change" _Language_: English / Nederlands / Français (a cookie on this device; without one the server's `DEFAULT_LANGUAGE`: `auto` unless set, the browser's language, else English; switching reloads the page), and _Appearance_: Automatic / Light / Dark (kept on this device; applied before the page paints, so no flash); _Colour_: five round swatches (Green, Teal, Blue, Plum, Berry), also per device and applied before the first paint; picking the server's `DEFAULT_ACCENT` forgets the device's pick; _Show the method structured_ (a switch, per device: recipes with a structure open on _Structured_).
- "Family": the family's name, and _Names in_: English / Nederlands / Français, the family's language (for everyone in the family: what a new family starts with and what pasted recipes are translated to; see DATA_MODEL.md, "Family language").
- Links: **Tidy up products**, **Categories**, **Loyalty cards**, **Connections**.
- "Sign out on this device".

## Tidy up products

<img src="screenshots/products.png" alt="Tidy up products" width="240" align="right">

- "Possible duplicates": likely duplicates (a plural, or a typo that keeps the first letter) with _Merge_ / _Not a duplicate_. Merging keeps the most used name, the other stays findable as an other name, and the history of both counts on.
- Search and every product with how it's used ("added 5× · in 1 recipe · on the list").
- A product row shows its category badge. A product opens a sheet: name, _Category_ (the same chips as on the list), _Other names_ (add/remove), _Is the same as…_ (merge), _Place in the shop_ per list (in the shop that list is in) with _Earlier_ / _Later_, _Delete product_ (not while it's on the list or in a recipe).

<br clear="right">

## Categories

<img src="screenshots/categories.png" alt="Categories" width="240" align="right">

- The family's categories as their badges, with how many products are in each. A family starts with eleven, in its language (_Fruit & veg_ … _Household_); new products get one from their name.
- Tap one to edit in place: _Name_ with _Save_, _Colour_ (eleven round swatches), _Remove category_ (after a confirm; its products go back to a category from their name, or none).
- _New category_: a name and _Add_; it gets the least used colour.
- A note that a connected assistant can sort all products at once, and changes what the family picked only after they agree.

<br clear="right">

## Connections

<img src="screenshots/connections.png" alt="Connections" width="240" align="right">

- What a connection does, and "To be honest": what an assistant reads goes to whoever runs it; assistants never put a meal's ingredients on the list.
- _Sign in from the assistant_: the MCP address with _Copy_, for assistants that sign in through the browser (OAuth). They land on the approval page and then show up under active connections.
- Active connections: name, who it acts as, what it may do, its language (that of the device that made it: the assistant's prompts and spoken answers), last used, _Revoke_. Keys made here and OAuth approvals look the same.
- _Connection with a key_, for anything that asks for a key (an MCP client without sign-in, Home Assistant, a dashboard, a script): _Name_, _Acts as_ (a member), _May_ (Read only / Read and add / Everything), _Create connection_. The key is shown once, with the ready-made `api-key: …` header and the three addresses (`/mcp`, `/api/add`, `/api/summary`). No client-specific commands: the screen doesn't favour one assistant.
- `/oauth/authorize` (claude.ai and other browser sign-ins) shows the same choices and _Allow_ / _Deny_. See [ASSISTANTS.md](ASSISTANTS.md).

<br clear="right">

## Signing in

- `/login`: "Your family name" and "Family code". Wrong codes are rate-limited per IP.
- `/who` ("Who are you?"): pick a name or add yourself. Once per phone.
- `/setup`: the first family on a fresh server (with the setup code from the server log), or a family invited with a one-time link: family name, family code (twice), your name. An invitation link first shows the welcome content below, with "Create your family" jumping to the form; only submitting the form uses up the invitation.
- `/welcome` ("What is MiseEnCart?", linked from `/login`, no session needed): what the app is, for people without a family yet. Plan the week (no AI), how it learns (regulars, shop mode, recipes), the optional assistant with an example chat, and how to put the app on the home screen on iOS and Android. Ends with "Ask whoever sent you this page for an invitation": there is no open sign-up. Its screenshots live in `static/welcome/` and are rewritten by `npm run screenshots` (in English, whatever the reader's language).

<img src="screenshots/welcome.png" alt="The welcome page" width="260">

## Admin (`/admin`)

Only for whoever runs the server; its own password, not linked from the family app.

- Families with members and since when: rename, _New family code_ (signs out their phones), disable / enable.
- _Create invitation_: a one-time link, valid 14 days; open invites can be revoked.
- Shared recipes on the server, with a way to remove one.

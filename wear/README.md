# MiseEnCart for Wear OS

Shop mode on your watch: the list in the order of your round, tap to tick, long press for
_Niet gekocht_, a tile with what's left. It talks to your MiseEnCart server itself, so the watch
works on Wi-Fi, LTE or through the phone's Bluetooth, without a phone app. How the server side
works: [docs/WATCH.md](../docs/WATCH.md).

Wear OS 3 or later (API 30+). Dutch, English and French, following the watch's language.

## Build and install

You need Android Studio (or the Android SDK with JDK 17) and a watch with developer options.

1. Optional: put your server in `wear/local.properties` so you don't have to type it on the watch:

   ```properties
   misencart.server=https://boodschappen.example.com
   ```

2. Open the `wear/` folder in Android Studio. It downloads Gradle and the libraries, and may
   offer to update the Android Gradle plugin: that's fine. Without Android Studio, run
   `gradle wrapper` once in `wear/` (any Gradle 8.x), then use `./gradlew`.
3. Turn on the watch's developer options (Settings → System → About, sometimes → Versions: tap _Build number_ seven
   times), then _Wireless debugging_. Pair it with Android Studio (_Device Manager → Pair devices
   using Wi-Fi_) or `adb pair <ip>:<port>` and `adb connect <ip>:<port>`.
4. Run the app from Android Studio, or `./gradlew installDebug` (or `installRelease`: shrunk, signed
   with the debug key, fine for your own watch).

Tests: `./gradlew test` (the outbox, the list parser, the wire format).

## Pair

1. Open MiseEnCart on the watch, check the server address and tap _Koppelen_.
2. The watch shows a code like `K7P4-QX2M`. Tap _Open op gsm_ to open the right page on your
   phone with the code filled in, or type it yourself under **Instellingen → Koppelingen →
   Horloge koppelen**. Choose who the watch ticks off as and tap _Koppelen_.
3. The watch opens shop mode. Add the _Boodschappen_ tile if you like.

To unpair: _Instellingen_ at the bottom of the watch's list, then revoke the watch under
Koppelingen in the app (revoking alone is enough too: the watch notices on its next request).

## Shopping

- _Start met winkelen_ starts a trip, as on the phone; you can also start on the phone and continue
  on the watch, or the other way around.
- Tap a product to tick it, tap again to untick. Long press for _Niet gekocht_ with an optional
  reason, or _Terug op de lijst_.
- _Klaar met winkelen_ at the bottom ends the trip: what's in the cart leaves the list, what wasn't
  bought stays.
- The other list (_Grote inkoop_) is one tap away at the bottom.
- No signal in the shop: keep ticking. Taps are kept on the watch and sent in order when the
  server can be reached again ("Geen verbinding · je vinkjes worden bewaard").

## Code

- `data/`: the API client (`Api`), the list and mutation types (`Model`), the offline outbox
  (`Outbox`, pure functions) and what's stored on the watch (`Store`).
- `ShopViewModel`: pairing, polling while the app is on screen, sending the outbox.
- `ui/`: Compose for Wear OS screens; `tile/`: the tile.
- No libraries beyond AndroidX: `HttpURLConnection` and `org.json`.

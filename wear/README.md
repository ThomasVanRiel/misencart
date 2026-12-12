# MiseEnCart for Wear OS

Shop mode on your watch: the list in the order of your round, tap to tick, long press for
_Not bought_, a tile with what's left. It talks to your MiseEnCart server itself, so the watch
works on Wi-Fi, LTE or through the phone's Bluetooth, without a phone app. How the server side
works: [docs/WATCH.md](../docs/WATCH.md).

Wear OS 3 or later (API 30+). English, Dutch and French, following the watch's language (English otherwise).

## Build and install

You need the Android SDK (Android Studio installs it in `~/Android/Sdk`), a JDK 17 or later with
`javac` (Android Studio's own, `/opt/android-studio/jbr`, is picked up) and a watch with developer
options. Gradle comes with `./gradlew`.

1. Optional: put your server in `wear/local.properties` so you don't have to type it on the watch:

   ```properties
   misencart.server=https://boodschappen.example.com
   ```

2. Turn on the watch's developer options (Settings → System → About, sometimes → Versions: tap
   _Build number_ seven times), then _Wireless debugging_, and connect adb to it:
   `adb pair <ip>:<port>` and `adb connect <ip>:<port>` (or Android Studio's _Device Manager → Pair
   devices using Wi-Fi_).
3. From the repository root:

   ```sh
   wear/tools/build.sh           # unit tests, lint and a debug APK
   wear/tools/build.sh install   # the same, then install it on the watch
   wear/tools/build.sh release   # also a release APK: shrunk, signed with the debug key, for your own watch
   ```

   The script finds the SDK (`ANDROID_HOME`, else `~/Android/Sdk`, written to `local.properties`)
   and the JDK, and logs to `wear/logs/build.log`. APKs land in `wear/app/build/outputs/apk/`.
   Opening `wear/` in Android Studio works too.

Tests (the outbox, the list parser, the wire format) run with every build; on their own:
`./gradlew :app:testDebugUnitTest` in `wear/`.

## Pair

1. Open MiseEnCart on the watch, check the server address and tap _Pair_.
2. The watch shows a code like `K7P4-QX2M`. Tap _Open on phone_ to open the right page on your
   phone with the code filled in, or type it yourself under **Settings → Connections → Pair a
   watch**. Choose who the watch ticks off as and tap _Pair_.
3. The watch opens shop mode. Add the _Shopping_ tile if you like.

To unpair: _Settings_ at the bottom of the watch's list, then revoke the watch under
Connections in the app (revoking alone is enough too: the watch notices on its next request).

## Shopping

- _Start shopping_ starts a trip, as on the phone; you can also start on the phone and continue
  on the watch, or the other way around.
- Tap a product to tick it, tap again to untick. Long press for _Not bought_ with an optional
  reason, or _Back on the list_.
- _Done shopping_ at the bottom ends the trip: what's in the cart leaves the list, what wasn't
  bought stays.
- The other list (_Big shop_) is one tap away at the bottom.
- No signal in the shop: keep ticking. Taps are kept on the watch and sent in order when the
  server can be reached again ("Geen verbinding · je vinkjes worden bewaard").

## Code

- `data/`: the API client (`Api`), the list and mutation types (`Model`), the offline outbox
  (`Outbox`, pure functions) and what's stored on the watch (`Store`).
- `ShopViewModel`: pairing, polling while the app is on screen, sending the outbox.
- `ui/`: Compose for Wear OS screens; `tile/`: the tile.
- No libraries beyond AndroidX: `HttpURLConnection` and `org.json`.

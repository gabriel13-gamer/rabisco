# Rabisco — native app (Android + iOS)

A Capacitor shell around `../public/index.html`: the same app, but installed as a real
app with its own icon, splash screen, full-screen canvas, hardware back button — no
browser chrome and no "add to home screen" bookmark.

```
app/
  build-www.sh        copies ../public/index.html into www/ and injects native.js
  native.js           server setup screen, per-install visitor ID, back button
  capacitor.config.json
  android/            Capacitor Android project (appId: app.rabisco)
  ios/                Capacitor iOS project (open App.xcworkspace on a Mac)
  resources/          icon/splash generator (make-assets.py) + PNGs
```

## How it connects to your server

The app has no bundled data — it talks to your Rabisco server, so it can share boards
with the browser version. On first launch it asks for the server address
(`https://your-app.onrender.com`, or `http://192.168.1.20:8000` on a home network).

- The address is stored on the device and reused on every launch.
- To change it later: **long-press the Rabisco logo** on the home screen.
- Each install gets its own visitor ID (sent as `x-visitor-id`), so two phones are two
  different people — the browser version doesn't send that header at all, so every
  browser visitor currently shares one identity on the server.

Requirements on the server side: reachable from the phone, and the CORS headers in
`server.js` (already added) — otherwise the WebView blocks the API calls.

## Android

Build the APK (JDK 17 + Android SDK 34):

```bash
cd app
npm install
npm run sync
cd android
./gradlew assembleRelease        # app/build/outputs/apk/release/app-release-unsigned.apk
```

Then align and sign it once with your own key:

```bash
keytool -genkeypair -v -keystore rabisco-release.jks -alias rabisco \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Rabisco,O=Rabisco,C=PT"

zipalign -p -f 4 app-release-unsigned.apk rabisco-aligned.apk
apksigner sign --ks rabisco-release.jks --ks-key-alias rabisco \
  --out Rabisco-1.0.0.apk rabisco-aligned.apk
```

Or open `android/` in Android Studio and press Run / Build > Generate Signed Bundle.

Install on the phone: copy the APK over, tap it, allow "install unknown apps" for the
file manager, done. For future updates you must sign with the **same** key — with a
different key Android refuses to update and you have to uninstall first. Keep
`rabisco-release.jks` (and its passwords) outside the repo; the repo is public.

Google Play, when you want it: build an `.aab` (`./gradlew bundleRelease`), upload it,
and use Play App Signing. New personal Play accounts must run a closed test with ~12
testers for 14 days before production.

## iOS

iOS needs macOS + Xcode, Apple's tooling is not optional:

```bash
cd app && npm install && npm run sync
npx cap open ios            # or open ios/App/App.xcworkspace after `pod install`
```

1. Xcode → target `App` → Signing & Capabilities → pick your Apple ID team.
2. Plug in the iPhone, select it as the run destination, press Run.
   Free Apple IDs work, but the build expires after 7 days and needs re-running.
3. For TestFlight/App Store: paid Apple Developer account ($99/yr), then
   Product > Archive > Distribute App.

The bundle ID is `app.rabisco` — change it in Xcode and in `capacitor.config.json`
(and in Android's `build.gradle`) before publishing anywhere.

iOS notes:
- `Info.plist` has `NSAllowsArbitraryLoads` so plain `http://` LAN servers work.
  Remove it and use HTTPS-only if you ever ship to the App Store, review may ask.
- `ios/App/Pods` is not committed; `pod install` (or `npx cap sync ios`) creates it.

## Free iPhone install (no developer account)

Apple only installs signed apps, so there is no plain "download and tap" for iOS. The
free path is sideloading: `.github/workflows/ios-ipa.yml` builds an unsigned `.ipa` on a
macOS runner (Actions > iOS unsigned IPA > Run workflow, or every push to `native-app`),
and you sign it with your own Apple ID on your computer.

1. Download `Rabisco-1.0.0-ios-unsigned.ipa` from the release.
2. Install Sideloadly (Windows/macOS) or AltStore, plug the iPhone in with a cable.
3. Drop the `.ipa` in, enter your Apple ID, start. The app appears on the home screen.
4. iPhone: Settings > General > VPN & Device Management > trust your Apple ID.
   iOS 16+ also needs Settings > Privacy & Security > Developer Mode > on, then reboot.
5. The signature lasts 7 days and allows 3 sideloaded apps; re-run Sideloadly to renew.
   Never use a paid Apple ID you care about for this; a free/secondary one is fine.

Computer-free option is TestFlight, which needs the paid Apple Developer account ($99/yr).

## Icons and splash

`resources/make-assets.py` draws the app icon and splash from the same mark as the web
app and writes the Android mipmaps + iOS asset catalog. Re-run it after changing the
logo:

```bash
python3 resources/make-assets.py
```

## Notes / limits

- The shell bundles the UI for instant startup, but data still lives on your server.
  No server → the app shows the setup screen instead of pretending to work offline.
- The widget/"add to home screen" flow is web-only; inside the app a widget opens as a
  normal screen.
- `native.js` patches `window.fetch` only to tag API calls with the visitor ID.

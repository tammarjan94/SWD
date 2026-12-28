# SWD for Android

[Download SWD 3.0.0](https://tammarjan94.github.io/SWD/SWD-3.0.0.apk) · [Android test results](https://github.com/tammarjan94/SWD/actions/workflows/phone.yml) · [Website and updates](https://github.com/tammarjan94/SWD/actions/workflows/pages.yml)

Install the signed APK once. The app is named **SWD** and uses `pk.swd.weather`. It needs Android 8 or later with an up-to-date Android System WebView. It has its own settings, so a previous TMD installation or web app can remain installed. Select saved locations again in SWD. Location access is optional.

## Updates on a phone

Open SWD online to receive changes. **More → Automatic updates** shows the current status and includes a manual **Check** button. The app also checks after returning to the foreground, on reconnection and every 15 minutes while open. Checks normally read just a small manifest. If the content has changed, SWD downloads the web files and waits until a dialog or input is clear before refreshing. An initial or saved version opens even if a connection is unavailable. Fresh observations, weather models, map tiles and newly published issues need a connection. Alerts run while SWD is open and active.

## Publishing

Change the shared web source or Android web adapter on main. A successful GitHub Pages publication distributes the interface, weather calculations and regional forecasts to installed copies. The original Android installer remains available as a starting point. GitHub publishes the update files together in the same Pages deployment.

- [swd-android.json](https://tammarjan94.github.io/SWD/swd-android.json) gives the schema, web release ID, byte count and SHA-256 digest. The digest identifies the zipped mobile web resources. A new web release can retain the same Android package version.
- The app retrieves the manifest and archive only from the configured HTTPS Pages URL. The digest detects incomplete or mismatched downloads. The repository and Pages deployment are trusted to publish the content. Protect write access to both.
- The app restricts file names, sizes, types and entry counts, checks the release marker, stages the files privately and verifies that the new screen starts before remembering it. If verification fails, the previously working copy or the bundled version remains available. The release never contains an Android installer or native libraries. Changes to Android permissions or native host code require a separately signed APK update.
- Weather data refreshes separately. The [Pages operations guide](../deploy/README.md) explains the schedule, archive and forecast inputs.

## Build and verify

Start at the root on Linux x86-64 with Node 24, Java 17 or 21, Python 3, zip and unzip.

```sh
npm ci --ignore-scripts
npm run verify
python3 phone/pack.py
python3 android/tools/setup-android.py
bash phone/build.sh
sha256sum -c phone/release/SHA256SUMS
android/.android/android-14/apksigner verify --verbose --print-certs phone/release/SWD-3.0.0.apk
```

The build produces an unsigned test file in `phone/out/`. The released APK uses version code 1, target API 34 and the signing certificate SHA-256 fingerprint `cf896e4a1fe35306972d7141d8ac81c821afda653a47f92f7fe0d56de4bea1af`. Use the same private signing key and increase the version code for a native update. Keep the key and password out of GitHub, the APK and deployment logs.

The Android workflow uses a disposable certificate and a distinct starting digest to exercise offline launch, reconnection, automatic upgrade and a second offline launch. It then installs the public signed APK on the clean emulator. The Java checks reject damaged, incomplete or unsafe packages. The mobile browser test covers the status display, manual check, dialog handling, seasonal screen and PNG/PDF export messages.

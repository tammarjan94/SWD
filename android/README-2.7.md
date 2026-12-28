# TMD 2.7 for Android

26 December 2026 · pk.tmd.weather · version code 9

Open the signed APK in the separate TMD-2.7.zip to update an existing official TMD 2.6 installation. Keep your app data. Use a current Android System WebView. No signing material is bundled. This is the TMD package, separate from TJ Rain.

## Where to look

- Open **Seasonal → Monthly → Review → One month ahead**. Monsoon casebook shows the selected point’s 16 cases and filters. New forecasts use the earliest 2.7 record saved on this device for each target. Later revisions and older runs remain in the forecast change tracker. Verification needs a complete ERA5 month and the next archive refresh.
- Select next month in May through August. Rainfall evidence displays the most recent eligible sea temperatures, basin forecast anomalies and change from 2.6 when available. An unavailable source does not represent zero rain.
- Open [the offline study](docs/current/TMD-2.7-Monsoon.html) for interactive comparisons of all 288 cases and the 480 climate associations. The [research notes](monsoon/README.md) describe the methods, gaps, reproduction steps and the data files.
- The one-month JJAS score is 129/288 (44.8%) versus 120/288 (41.7%). The 90% objective was missed. There were 28 corrections and 19 regressions. The all-month score at this same lead is 408/864 (47.2%) versus 399/864 (46.2%). The 2021–24 figures are retrospective and have been seen during development.
- Only the next calendar month’s June–September rainfall adjustment at 18 Pakistan points changed. The tracker, systems, global reference, 30-day model, later leads, seasonal three-month estimates, temperature and short-range TJ Rain 5.6 pipeline remain unchanged. The day of issue varies. One month ahead does not imply a full 30-day lead.

## Build and verification

Check the original files before regenerating any outputs. Supply Android platform 34, build tools with aapt, d8, zipalign and apksigner, Eclipse ECJ, a Java runtime, Node, zip and unzip. Set BT to the build-tools directory, JAR to android.jar and ECJ to the compiler JAR. Defaults are .android/android-14, .android/android-34/android.jar and .android/ecj.jar. The build script produces only an unsigned package.

```sh
sha256sum --quiet -c SOURCE-SHA256SUMS
python3 checks/audit-release.py /path/to/TMD-2.6.apk
bash tools/build-unsigned.sh
python3 checks/release.py /path/to/TMD-2.6.apk /path/to/TMD-2.7.apk
node checks/monsoon.cjs
node checks/reconcile.cjs
python3 checks/monsoon_report.py
```

The final Python test uses Playwright and Chromium. Set CHROMIUM to the executable path if needed. To check against the original TJ Rain source and external raw archives, use the following command in a disposable copy. The extractor rewrites the engine using the original reference.

```sh
RAW=/path/to/raw SST=/path/to/sea bash checks/verify27.sh /path/to/work56/app/assets/index.html
```

The external raw archives, old signed APK and build tools are not included. [Earlier notes](README-2.6.md) describe the tracker checks. [Current results](docs/current/) include the engine parity run across 85 inputs and 680 three-hour windows, release inventory, signer, controls and limitations. The app adds one fixed NOAA HTTPS route with a validated year. Permissions are unchanged. The APK was checked with apksigner, aapt and zipalign.

A stock Android 9 emulator accepted a signed in-place 2.6 → 2.7 update with unchanged UID and first-install time. Its old WebView 66 cannot run the JavaScript. The modern Chromium tests used the signed APK assets, including recorded external data and offline replies. A separate same-origin browser simulation preserved a prior IndexedDB record and local storage when switching signed versions. No current physical device or actual user records were available. No store release or remote deployment was performed.

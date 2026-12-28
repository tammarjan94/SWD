# TMD 2.9.5 for Android

27 December 2026 · pk.tmd.weather · version code 14 · Android 8.0 or later

This is an update to the official TMD 2.7 application. The launcher, package name, signing certificate, permissions and WebView origin are retained. The app opens on the native regional outlook. The original weather screens keep their Android WebView process and storage origin. This distribution contains one signed application.

## Install

Open the signed APK from the top level of the distribution. Choose **Update** when Android recognises the installed TMD package. Keep the existing app and its data. If Android reports a conflict, stop and check the installed package and certificate before removing anything. An existing standalone Lab installation uses a different application ID and keeps its own data. This release does not automatically move records between applications. No publisher signing credentials are included.

## What changed in 2.9.5

TMD now opens without creating a WebView. The original launcher routes weather and storm widgets to the existing weather module. The regional forecast continues to work offline. No rainfall weights, historical cases or daily model inputs changed from 2.9.4. The app header provides direct access to Weather and Point tools. The previous Seasonal route still works on devices with WebView.

## Use the forecast

- Open **TMD → Outlook**. In the original Weather view, use **Seasonal** to reach the same regional tools. Choose Sindh, Punjab, KPK or Balochistan. The first choice covers the entire province. The other five choices cover district groups, also selectable on the map.
- Choose **Full year**, one of four season tabs, or any monthly tile. WD covers January and February, with December shown separately. Pre-monsoon covers March–May, monsoon June–September and post-monsoon October–November. March can still be affected by western disturbances.
- **Rainfall assessment** gives the evidence for each category. **What to watch** describes how the weather could change the outcome. **Climate drivers & model evidence** includes historical analogues, forecast ocean and air anomalies, 200 hPa heights and five related model means where available.
- The original December 2026 guidance runs through August 2027. September–December are history-based estimates. The complete monsoon and year have partial model coverage. An empty model field is never treated as a dry forecast.
- **Check this forecast period** opens matching historical cases. **Backtest** can also compare other issue windows, filter by region, target and year, switch among GPCC, CHIRPS and GPCP, display misses only and save a CSV. Tap an individual result for rainfall and reference-specific thresholds. The 2024 expert panel has a separate provincial review.
- **Updates** can fetch the previous calendar month’s NMME precipitation issue for a selected 2027 month. The update runs a separate, rainfall-only method and keeps the latest successful result on the device. The original December outlook and totals stay fixed. A missing or malformed download cannot replace a valid saved field. An internet connection and a published NOAA file are required for a new issue. Original forecasts, maps and backtests work offline. Save the original outlook as a printable HTML file or a CSV from this tab.
- **Weather** opens the existing home screen with TJ Rain 5.6, storm tracking, maps and Earth. **Updates → Opening screen** chooses between Regional outlook and Weather for a future launch. A failed browser launch resets the choice to Regional outlook.
- **Point tools** opens the existing TMD 2.7 seasonal controls. This preserves its earlier forecasts, one-month review, verification, inputs, point and world tools. Existing model records keep the 2.7 model identifier. The regional screen uses native Android controls in its own process. Both Weather and Point tools require a compatible Android System WebView. If WebView cannot start, check for WebView updates. Keep TMD and its data installed. See [the Android test record](annual/checks/android-install.md).

## Accuracy and interpretation

Regional forecasts are experimental. In the 2019–2026 June–September previous-month test, 277 of 640 sub-regional calls agreed with the GPCC gauge analysis (43.3%). Always predicting above normal scored 309 of 640 (48.3%). Across the same cases CHIRPS agreement was 286 of 640 (44.7%) and GPCP agreement was 268 of 640 (41.9%). The 90% target remains unmet. This build extends geographic coverage and verification. It does not establish a skill improvement over 2.7.

[Read the full verification](annual/VERIFICATION.md) and [method, references and limitations](annual/METHOD.md). The original 2.7 point study remains in [the 2.7 notes](README-2.7.md). These studies have different reference products, time windows and spatial units. A 2027 forecast weight is not an observed hit rate. A regional seasonal total cannot establish a local flood outcome.

## Source and tests

- The app starts from the original 2.7 Android sources. The daily TJ Rain 5.6 code and data preparation, storm tracking, widgets, map controls and point rainfall algorithms are retained. The pre-update source manifest is archived as SOURCE-2.7.sha256. Use SOURCE-SHA256SUMS for this release.
- [Regional method](annual/METHOD.md) lists the reproducible Python and JVM checks. [Verification outputs](annual/checks/) contain the release test logs. Java compilation uses Android platform 34, build tools, ECJ and Java. Set BT to the directory with aapt, d8, zipalign and apksigner, JAR to android.jar and ECJ to the compiler JAR. Node.js, zip and unzip are also required.
- Run `sha256sum --quiet -c SOURCE-SHA256SUMS` before editing. Run `bash tools/build-unsigned.sh` to produce a local unsigned build in out. A differently signed package cannot update an existing official installation. Keep publisher credentials separate.
- With the original signed 2.7 APK and the new signed APK, run `python3 checks/release295.py OLD.apk NEW.apk` and `python3 checks/preserve_ui.py OLD.apk NEW.apk`. Set CHROMIUM to an installed browser executable for Playwright. Run `python3 checks/routes_ui.py NEW.apk` and `python3 checks/season_ui.py NEW.apk` for the weather navigation and point views. Run `python3 annual/check_ui.py` to exercise the printable report. Run `node checks/daily.js OLD_ASSET_DIRECTORY` to compare the daily engine against 2.7.
- Historical 2.8 and 2.9 research, including the earlier experiments, diagnostics and expert-panel verification, is stored under history. These are reference snapshots. Older instructions, metrics and prototype names inside those folders apply only to the corresponding research. Only the current app directory is compiled. No separate Lab APK is distributed.

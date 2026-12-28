# TMD 2.6 for Android

Package `pk.tmd.weather` · version code 8 · 26 December 2026

Install the signed APK over TMD 2.5 and keep app data. Android 8+ requires a current Android System WebView. The Android 9 emulator accepted the package update with the same UID and first-install timestamp. Its stock WebView 66 cannot run the JavaScript. Current Chromium tests used the packaged web assets, an Android bridge stub and archived provider inputs. Physical device and continuous live network operation remain unverified.

**Storms** loads up to eight scans. **Track Lahore** selects Lahore as the app location. Tap **Lahore City**, **Cantt**, **District** or **My pin** to change the area used for projected paths. Use the time slider to pause, the speed button to change playback speed, and the final-frame button to hold on the newest image. A foreground check runs every five minutes. Playback pauses in the background. A device setting that disables motion also disables automatic playback. Optional Android background alerts use the original scheduled worker and the point-based native estimator.

Read [the 2.6 report](docs/v26/TMD-2.6-Results.html) for sample sizes, issues with conditional tracks, time gaps, seasonal regressions, and the scope of the tests. The older research and miss explorer in the same folder describe the 2.4 vs 2.5 comparison. See [the prior release notes](README-2.5.md) for its full research environment. Run the older reconstruction commands in a separate 2.5 checkout as they overwrite active assets.

## Build and integrity

Run `sha256sum -c SOURCE-SHA256SUMS` from this folder before generating any output. Supply Android platform 34, Android build tools including aapt and D8, a Java runtime, Eclipse ECJ, Node, zip and unzip. Set BT to the build-tools directory, JAR to android.jar and ECJ to the compiler JAR. The default layout is .android/android-14, .android/android-34/android.jar and .android/ecj.jar. Signing material and build tools are excluded.

```sh
bash tools/build-unsigned.sh
python3 checks/audit-release.py /path/to/TMD-2.5.apk
python3 checks/release.py /path/to/TMD-2.5.apk /path/to/TMD-2.6.apk
bash checks/verify26.sh /path/to/work56/app/assets/index.html
```

The last command uses the original TJ Rain 5.6 reference and the earlier raw test archive via RAW. Reference comparisons and recorded output are in docs/current. The release script verifies the single TMD signer, package, alignment, asset contents and original engine and forecast loader.

## Verification from the included seasonal data

The 2.5 ledger remains at research/hindcasts.csv.gz. The 2.6 ledger is research/v26-hindcasts.csv.gz. The development screen with rounded probabilities is approximate. The full-precision JavaScript replay and separate Python reconstruction determine the final results. The regional correction applies to eligible monthly point forecasts only. Its weights are based on the last five years of 18 point histories, with 240 km exponential decay, a five-calendar-month neighbourhood around the target and 18 pseudo-observations of shrinkage. For each peer, subtract the local 1981–2010 class frequencies. Add the resulting shrunk spatial residual to log probabilities and renormalise. The cutoff excludes the issue month and its immediate predecessor and never extends past December 2024. Missing predictors preserve the original fallback. Monsoon, temperature, three-month, global and TJ Rain 5.6 methods are unchanged.

```sh
mkdir -p out
python3 research/regional26.py
python3 research/regional26.py --test
python3 research/regional26.py --test --rank
python3 research/monsoon26.py
node research/replay26.cjs --pooled
python3 research/guard26.py
node research/replay26.cjs
node research/review26.cjs
python3 research/check26.py
node checks/reconcile.cjs
node checks/outlook.cjs
node checks/paths.cjs
```

The gate uses two pre-2021 intervals. The rule was chosen after inspecting retrospective regressions. This is a model-development comparison. A genuinely independent future test requires logging issues before observing outcomes. Neither the 2021–24 rows nor previously reviewed misses qualify as fresh tests.

## Storm replay and interface checks

Use Python 3 with Pillow, NumPy, pandas, requests and Playwright. Set JSON_JAR to org.json 20250517 for JVM tests. The two helper shell scripts use .android/ecj.jar. The replay input directory contains PNGs only, outside the source. The source list and SHA-256 checksums for each archived image are in tracker/sources.csv. Recheck returned times, since the WMS service can silently substitute the nearest frame. A rerun against a newer archive can have different coverage.

```sh
mkdir -p ../data26/h
(cd ../data26 && python3 ../TMD-2.6/tracker/download.py 34 $(cat ../TMD-2.6/tracker/windows.txt))
python3 tracker/extra.py ../data26/h
sha256sum -c tracker/frozen.sha256
bash tracker/run.sh ../data26/h
bash checks/reader.sh ../data26/h
python3 checks/storm_ui.py /path/to/TMD-2.6.apk
python3 checks/season_ui.py /path/to/TMD-2.6.apk
python3 checks/earth_ui.py /path/to/TMD-2.6.apk
```

Set CHROMIUM to a recent Chromium executable. The desktop scanner test uses Java ImageIO shims under checks/scans and a mock HTTP handler, independently checking every mask cell against Python. These classes are outside app and absent from the APK. See tracker/summary.csv, tracker/verification.csv, tracker/metrics.json and docs/current. An empty cell means no estimate. A blank image cannot establish dry ground.

## Map data and credit

The vector layer in app/assets/lahore.json contains simplified OpenStreetMap relations 16117507 (Lahore City tehsil), 16108409 (Lahore Cantonment tehsil) and 16117666 (Lahore District), as well as regional roads and rivers. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [Geofabrik](https://download.geofabrik.de/asia/pakistan.html). The derived database is available in this ZIP under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Coordinates are longitude, latitude. The lines are approximate reference boundaries.

The terrain file combines simplified [Natural Earth](https://www.naturalearthdata.com/) roads, water and built-up areas with filtered [GeoNames](https://www.geonames.org/) labels under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The embedded country and province layers come from TMD 2.5. Rebuild with tracker/osm.py and tracker/cartography.py using pyosmium, Shapely and pyshp with the data directory as first argument. File names and hashes are in tracker/inputs.txt and tracker/inputs.sha256. Download links can change. The actual vector extracts are bundled. See docs/sources.md for earlier provider acknowledgements.

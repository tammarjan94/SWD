# TMD 2.3 for Android

Version code 5 uses the Android package `pk.tmd.weather` and the same release certificate as TMD 2.2. Extract the app ZIP and tap `TMD-2.3.apk` to update in place. Keep the existing installation and app data. Android 8 or later and an up-to-date Android System WebView are required.

The app starts at Shadi Palli, Sindh, Pakistan (25.5210332 N, 69.2308432 E). Tap the place name to search, enter decimal coordinates, use a one-time device location or star up to 20 places. Times follow the selected location when its time zone is available. UTC is the fallback. TMD stores the selected place, favourites and latest usable forecast under its existing origin. Offline fallback is limited to matching coordinates and a six-hour maximum age. TJ Rain has a separate identity and database. This app does not access My tests.

## Earth in 2.3

Choose **Earth** in the bottom bar to see [Earth Nullschool](https://earth.nullschool.net/) centred on your selected place. The interactive site runs separately from TMD. The Earth tab adds its own geographic overlay. The external browser shows the original website.

- Tap the place name in the header for a worldwide search, saved locations, coordinates or **Use my location**. The selected place also supplies the weather forecast. A teal dot and a name identify your place on the globe.
- Drag to explore. Pinch or tap **+** and **−** to change scale. Tap the target to return. The expand control opens a larger map. Tap it again or use Back to exit full screen.
- Use **Countries**, **Provinces** and **Cities** to switch individual layers. Selections persist. Solid ivory lines mark regular country borders. Teal dashes show states and provinces at regional scales. Amber dashes show disputed or uncertain lines. Boundaries are approximate.
- Tap the website's **earth** menu for wind, other weather layers, pressure levels and times. Tap a point for the site's reading. This does not change TMD's forecast location.
- **Map guide** offers the original map, a browser link, offline boundaries and a reset. The overlay pauses during movement, when the website menu is open and on unsupported projections. **Reset globe** restores the standard projection and surface wind view.
- A failed page load opens a local reference map. **Retry** reconnects. If the site opens but its weather imagery is blank, use **Map guide → Use offline boundaries**. The local map contains no weather observations.

The site can read the rounded map centre in the link when Earth is opened. Only TMD has the device location control. The website cannot call the app's native interface. Opening Earth does not enable background location. The 5.6 engine, the forecast loader, the storm tracker and the weather systems module are unchanged.

[Earth integration and checks](docs/verification.md) · [Sources](docs/sources.md) · [Projection checks](docs/earth.txt)

## Weather systems from 2.2

Weather systems now analyses wind and geopotential height together. The label **WD** identifies a western disturbance in the model. Rotation strength appears separately. A **UAC** requires evidence of closed circulation. A solid dot shows a position, a hollow ring shows a trough axis, and a leader line attaches the label. The dots and paths represent model estimates or dated agency reports.

The viewer checks a selected closed centre using 49 additional locations when possible. At another forecast step, tap **Refine position** to request a closer check. **Wide** uses a 340 km regional grid and a 90 km local grid. **Closer** uses 145 km and 45 km. These are nominal sample spacings. A refined model position can still differ from the observed system. If local low pressure samples are too close in value, TMD keeps a broad regional centre and marks that estimate with a dashed ring. A matching IMD or JTWC track takes display priority over a nearby model surface low. The details retain the model offset.

[Verification and limitations](docs/verification.md) · [Regional method](docs/systems.md) · [Model comparisons](docs/regional.txt)

## Where to look

- **Today** shows current weather, an animated sky, the TMD outlook, a separate tracker summary, hourly details, air quality, dust, sunrise, sunset, daylight and approximate moon phase.
- **Forecast** starts with the unchanged TJ Rain 5.6 outlook over eight three-hour windows. It compares GFS, ECMWF and ICON, including disagreement on precipitation totals and peak timing. Tap 7 days or 14 days for the separate Open-Meteo daily outlook. Daily percentages are the maximum hourly chances reported by that provider.
- **Storms** shows recent precipitation motion, possible bypass, strength changes, projected timing where available and a separate optical flash distance. Open the map to inspect the source images.
- **Maps → Weather systems** shows regional lows, upper-air circulations, western disturbances and tropical advisories. Today and Storms have shortcuts to the same viewer.
- **Maps → Satellite** combines cloud, rain and optical lightning layers at a common time. Use the six-hour timeline, playback, HD and full-screen mode. Rings are at 10, 20, 50 and 100 km when visible. Pan and zoom without changing the forecast location. Four separate map tabs show GFS temperature, wind, relative humidity and pressure. Their colours interpolate 25 model samples. Wind arrows point downwind.
- **Earth** combines Earth Nullschool with local boundaries, a place marker and city names.
- **More** offers device, dark and light appearance, an animation switch, four alert categories, two home-screen widgets and saved places. Allow notifications to use alerts. If the launcher cannot pin widgets directly, use its Widgets menu. Tap the TMD logo to review sources or clear saved locations and weather.

## Weather systems

1. Open **Maps → Weather systems**. Use **Selected place** for the forecast location or choose **Western route**, **Arabian Sea**, **Bay of Bengal** or **South Asia**. **Closer** uses a smaller grid. You can tap an unmarked point to inspect it and centre the map there without changing the home location.
2. Tap a marker or a track in the strip. **L** marks a model surface low, **UAC** an upper-air cyclonic circulation, **T** an upper trough and **WD** a western disturbance. These describe different structures and heights. Tropical classifications come from dated agency products where available. Tap the coloured summary under the map to see movement, trend, closest sampled approach and the dated track.
3. Slide or play the forecast in six-hour steps up to 72 hours. The dashed path shows supported future positions. The model base is the current UTC hour displayed in the selected time zone. Each agency position carries its own valid time. Tracks can start later or end early.
4. Choose **Compare ECMWF** to load a second regional analysis. Switch between GFS and ECMWF. A dotted path appears for a clear match between model tracks. A disagreement or missing match is useful information. It cannot be translated into a storm probability.
5. Check **Possible effects** for selected towns near the remaining path. Tap a row for its six-hour precipitation, 10 m wind and gust estimates. Rain colours include snow water equivalent. Use the wind, pressure and upper-air layers to inspect the surroundings. The map uses a coarse analysis grid and point samples can differ from the map shading.
6. Check **Tropical bulletins** for availability and links to PMD, IMD and JTWC. Consult official local warnings. The region viewer does not issue alerts.

The analysis runs on demand using model fields and dated bulletins. It uses no AI service. It cannot confirm rain in a village or guarantee landfall, intensity or arrival. See the [method and limits](docs/systems.md) and [regional checks](docs/systems.txt).

## Forecast and tracker separation

`app/assets/engine.js` and `app/assets/weather.js` match TMD 2.2 byte for byte. The first contains 18 verbatim sections of the TJ Rain 5.6 live pipeline. The second loads and aligns data, including GEFS members, earlier runs and the eight nearby points. Shadi Palli uses the original ring. Elsewhere the points are approximately 20 km out, spaced every 45 degrees. The code keeps consecutive whole-hour input labels for the engine and displays the actual instants in local time. Only `liveClassic` supplies the primary rain forecast. The added daily forecast, air estimates, imagery, motion, alert flags and settings are separate from that input packet. There are no test controls or archive replays in the APK.

`Scan.java` obtains up to four precipitation masks and three optical flash frames. `Motion.java` compares connected echoes on a local 2 km sampling grid. This is the processing grid, independent of satellite resolution. Motion requires three consecutive matching frames with consistent times. The tracker checks the projected footprint against a 4 km radius over the next two hours. It accounts for scan age and suppresses timing for ambiguous tracks, rapid decay, clipped or overly broad echoes, stale scans and missing frames. Estimates assume similar motion continues. Strength describes the relative echo signal. It does not measure storm severity. A disappearing mark can result from missing coverage. The map draws motion arrows only on a matching precipitation product and scan.

Satellite precipitation estimates, a nearby flash area and infrared cloud brightness cannot establish rainfall at a specific point. The lightning distance is to the nearest detected area in recent images. The actual strike may be elsewhere. Coverage can be limited near Shadi Palli. The separate Blitzortung viewer shows network detections where available. HD increases image dimensions without changing sensor resolution. Data gaps and server delays are possible. Forecast accuracy outside the original development area remains uncalibrated. Follow official warnings for safety decisions.

## Widgets, alerts and privacy

Weather and Storm Tracker widgets follow the selected place. Rain, lightning, strong wind and dust alerts are optional. A foreground forecast can flag the current three-hour window. Scheduled checks use recent rain and lightning data and current wind and dust estimates. They do not run a replacement rain forecast. Alerts use the following triggers.

- Rain is flagged by the 5.6 local rain indication for the current window, or by a projected overhead echo or onset within an hour.
- Lightning uses a recent optical flash area within roughly 30 km. The app checks up to three five-minute samples where available.
- Wind uses model gusts of at least 60 km/h or sustained wind of at least 45 km/h.
- Dust uses the original 5.6 dry gust signal, or estimated dust of at least 100 µg/m³ with gusts of at least 45 km/h. These are app thresholds. Visibility and airborne dust can vary.

Notifications have a cooldown per category and selected location. Android schedules connected checks approximately every 15 minutes with alerts, or every 30 minutes for widgets alone. Android can defer these checks, and some devices restrict background jobs. The app uses no background GPS. Disabling alerts and removing both widgets stops scheduled checks. See [sources and privacy](docs/sources.md).

## Build and verification

Use Linux x86-64 with Java 17 or 21, Python 3, Node 20 or later, zip and unzip. Run commands from this folder.

```sh
sha256sum -c SOURCE-SHA256SUMS
python3 tools/setup-android.py
node checks/smoke.cjs
node checks/earth.cjs
node checks/systems.cjs
node checks/regional.cjs
bash tools/build-unsigned.sh
```

Setup verifies pinned Android build tools, API 34 and the Java compiler. Existing paths can be set in BT, JAR and ECJ. The output is `out/TMD-2.3-unsigned.apk`. Store the TMD release credentials separately. For a future update keep the TMD package and certificate, increment the version code and update the corresponding build guard. Only a public certificate is distributed.

To check the engine against the original source, set ORIGINAL to the extracted TJ Rain 5.6 `work56/app/assets/index.html` outside this folder. Supply the two signed APK paths as PREVIOUS_APK (TMD 2.2) and NEW_APK (TMD 2.3) to check upgrade metadata.

```sh
node tools/extract.cjs "$ORIGINAL"
node checks/parity.cjs "$ORIGINAL"
python3 checks/release.py "$PREVIOUS_APK" "$NEW_APK"
```

The eight offline model replays use selected Open-Meteo fields in `checks/data`. To include baseline coordinates, supply the path to the 2.2 source copy of `app/assets/synoptic.js` as the first argument to `node checks/regional.cjs`. All fixtures stay outside the app.

For the offline Earth UI test, use Python 3.10 or later with Playwright and Chromium installed. You can set CHROMIUM to a local Chromium binary. Run `python3 checks/earth_ui.py` to check source files or `python3 checks/earth_ui.py "$NEW_APK"` to test the signed assets. This uses a simulated Android bridge and local map data.

For the optional desktop motion tests use a JDK and [JSON-java 20240303](https://repo.maven.apache.org/maven2/org/json/json/20240303/json-20240303.jar) on the classpath. Set JSON_JAR to that local JAR. Android supplies its own JSON implementation.

```sh
echo "3cf6cd6892e32e2b4c1c39e0f52f5248a2f5b37646fdfbb79a66b46b618414ed  $JSON_JAR" | sha256sum -c -
mkdir -p out/checks
javac -encoding UTF-8 -cp "$JSON_JAR" -d out/checks app/Motion.java checks/MotionTest.java
java -cp "out/checks:$JSON_JAR" pk.tmd.weather.MotionTest
```

See [verification results](docs/verification.md), [motion checks](docs/motion.txt), [forecast parity](docs/parity.txt) and [APK verification](docs/upgrade.txt).

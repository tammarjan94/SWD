# TMD 2.3 verification

25 December 2026 · pk.tmd.weather · version code 5 · baseline 2.2 code 4

## What changed

**Earth** is a sixth tab. TMD opens the live Earth Nullschool site in a separate WebView beneath the map area. The upper WebView draws the selected pin, local boundaries and names. The lower one handles map gestures inside that area. When a TMD sheet opens, touches stay in TMD. Closing the tab removes the viewer. The site has no TMD interface, local file access, content provider access or geolocation permission.

The viewer reads the current public map fragment, inner viewport dimensions and two display flags for the canvas and menu. Movement pauses the overlay. It redraws on the orthographic projection after the view settles. The full-screen and rotation logic measures the map area again. The site can read a centre rounded to 0.01 degrees. TMD projects the local pin from the original selected coordinates.

The website supplies the weather view. The overlay uses [Natural Earth data](sources.md) and local calculations. A separate local map appears after a main page failure. It can also be selected in Map guide. Individual weather images can fail even when the main page loads. A browser link opens the original website without the TMD overlay.

[Shadi Palli in the offline map](earth-offline.png) shows the signed app’s local assets rendered in mobile Chromium without a network layer.

## Geographic checks

- The live Earth site opened in a desktop browser at Shadi Palli. The link displayed 25.52° N and 69.23° E. At a viewport of 1363 × 936 CSS pixels and scale 1400, a selection at (781, 468) returned 73.745° E, 25.452° N. After dragging to a new map centre of 65.24° E, 28.06° N, the point at (781, 538) returned 69.746° E, 25.122° N. Reprojection missed the two screen positions by 0.031 and 0.120 CSS pixels. These values check the coordinate calculation in that browser only. They do not measure border or GPS accuracy.
- [Projection tests](earth.txt) covered 3,200 round trips at four scales and eight centres, including high latitudes and the date line. They also check the hidden hemisphere, unsupported projections, deep links, pressure level preservation, line extents and border samples on three continents.
- The atlas includes regular land boundaries, states and provinces, selected statistical divisions and a separate dashed category for disputed or uncertain lines. Long segments are subdivided at 0.35 degrees or less per axis before projection. Data are simplified for phone use. Province lines are suppressed at global scales. City labels are prioritised to reduce collisions.
- A displayed position depends on the projection, site timing, sensor quality and the precision of the selected location. Text, menus and positions can change if the website changes. This is a weather orientation map. It is unsuitable for surveyed boundaries or navigation.

## App checks

- [Earth UI test](earth-ui.txt) used the packaged app assets, Chromium and a simulated Android bridge. It covered the offline reference map, layer switches, place changes, simulated GPS, pan and zoom messages, unsupported projections, stale events, failure recovery, external link, full screen, Back and cleanup. Eight viewport sizes ranged from 320 × 640 to 1000 × 800, including 480 × 320 landscape.
- [App regressions](app-ui.txt) used signed APK assets and recorded or controlled weather responses. In a same-origin 2.2 to 2.3 browser simulation, two saved places, the selected city and the cached forecast survived. Other checks included six tabs, daily forecast periods, alert and widget calls, tracker handoff and a missing regional grid. These browser tests use simulated native calls.
- [Forecast parity](parity.txt) checked 18 original sections and exact outputs for 85 historic inputs plus four other packets. All 89 comparisons and 712 three-hour windows matched. This is a software regression test. The test set is not an independent score of forecast accuracy.
- [25 tracker checks](motion.txt), [80 regional checks](systems.txt) and [8 model replays](regional.txt) passed. The [previous regional evaluation](regional22.md) documents limitations and the earlier selection of reference cases. The 5.6 engine, forecast loader, tracker, satellite code and regional analysis were compared to 2.2 byte for byte.

## Android release

The signed 2.3 APK and 2.2 reference have the same package and single TMD certificate. Signing schemes v2 and v3 and 4-byte ZIP alignment passed. The permissions match 2.2. All APK assets match the packaged source. Private signing material is excluded.

[Signature](signature.txt) · [Package](badging.txt) · [Permissions](permissions.txt) · [Compatibility and SHA-256](upgrade.txt)


## Device testing limitation

The Android 13 x86_64 emulator on this host ran without hardware acceleration. The Android package manager could not finish installing the 2.2 reference during startup. Its storage service returned an initialization error when allocating space. There is no confirmed on-device upgrade or combined live WebView test. The signed package comparison, desktop site samples and simulated mobile checks above were completed independently. A physical Android phone was unavailable.

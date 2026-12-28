# Release verification

28 December 2026 · TMD 2.9.6, version code 15

## Android package

The [signed APK comparison](results/release.txt) verified the same pk.tmd.weather application ID, launcher, signing certificate, permissions, Android minimum and target as TMD 2.7. The new APK passed signature verification and alignment. The supplied source assets match those in the signed package. All 52 earlier assets and compiled resources are present. Changes to the original weather assets are confined to the host page, the tab controller, its menu and the seasonal view. New data and scripts run in that same tab.

The [TJ Rain regression](results/daily.txt) compared 96 synthetic packets and 768 three-hour windows against the original TMD 2.7 engine. No outputs differed. The daily engine and weather input files have identical SHA-256 digests. This checks software continuity and does not measure meteorological accuracy.

## Forecast calculations

The original offline [R5.3 run](results/full-replay.txt) verified 15 issues and passed its future-input perturbation tests. The [mobile rebuild](results/rebuild.txt) compared source-specific and shared predictions independently with the archived numerical ledgers. Each mode contains 435 seasonal and 1,740 monthly forecasts. Each forecast must agree within 0.000001 mm. All 84 previously correct R4 ERA5 categories were retained. The two missing gauge comparisons remain unscored.

| Reference | Season matches | Seasonal MAE | Monthly matches | Monthly MAE |
|---|---:|---:|---:|---:|
| ERA5 | 87/90 | 41.02 mm | 174/360 | 33.02 mm |
| CHIRPS | 82/90 | 53.48 mm | 184/360 | 38.17 mm |
| GPCC | 83/90 | 51.51 mm | 188/360 | 39.90 mm |
| CHIRP | 78/90 | 47.04 mm | 151/360 | 27.32 mm |
| CLIMAT gauges | 62/74 | 64.07 mm | 158/299 | 39.60 mm |

Figures above are reference-specific backtests. The same numerical forecast tested across products has different scores, available via Shared forecast. The full research handover includes those results and the rejected methods.

The December calendar exposes 425 combinations across 25 geographies and 17 periods. A further 17 values preserve the earlier combined lower group in the native archive. The January 2027 update parser used a real archived December 2026 NMME file. All 26 weighted area anomalies matched the reference calculation. An incorrect issue, corrupted latitude, truncated response and empty grid were rejected. This does not test future NOAA availability.

## Interface and stored history

[Interface tests](results/ui.txt) used Chromium with assets extracted directly from the signed APK, local files for forecast data and a simulated Android bridge. The tests covered 320, 360, 393, 412 and 680 CSS-pixel widths, dark and light modes, each month of 2027, selection in all four provinces, April-input availability, replay source changes, gauge gaps, report generation and region persistence. Copy, PNG and PDF payloads reached the simulated host. The Android system file picker and a physical handset were not exercised. The preview is a capture of the signed interface in this test environment.

In the [storage test](results/storage.txt), the signed 2.7 interface wrote a 12-month forecast to IndexedDB, then the signed 2.9.6 interface read the original record unchanged on the same origin. The region selection is stored separately. [Local tool checks](results/local.txt) covered climate charts, 30-day guidance, satellite comparisons, station selection and previous analysis functions. [Navigation checks](results/routes.txt) verified that Seasonal opens inline. Tests are evidence for the listed scenarios and do not guarantee every device configuration.

## Repeat the package checks

Set BT to the Android build-tools directory and CHROMIUM to a Chromium executable. Use Python Playwright for the interface tests. Supply an original signed TMD 2.7 APK for the cross-version checks. Run from the TMD-2.9.6 directory with the new APK in its parent directory.

~~~sh
python3 region/verify.py
python3 checks/release296.py /path/to/TMD-2.7.apk ../TMD-2.9.6.apk
python3 checks/preserve_ui.py /path/to/TMD-2.7.apk ../TMD-2.9.6.apk
python3 checks/routes_ui.py ../TMD-2.9.6.apk
python3 checks/season_ui.py ../TMD-2.9.6.apk
GRID="$PWD/region/checks/NMME.prate.202612.ENSMEAN.anom.nc" python3 region/checks/ui.py ../TMD-2.9.6.apk /tmp/tmd296-preview
node checks/daily.js /path/to/TMD-2.7/app/assets
~~~

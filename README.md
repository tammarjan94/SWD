# SWD 2.9.7 · Private development preview

**28 December 2026, Pakistan time** · Continued from TMD Android 2.9.6 and web v2, upstream web snapshot 9de7b958616716871b251b0447df46f3e0a0ba3b. Start with this document and CHECKPOINTS.md. The older release notes under android/ describe the baseline.

## Phone and website

- The preview APK installs alongside the official app using pk.tmd.weather.swdpreview and separate storage. Keep TMD installed. A temporary preview certificate was used. A separately built preview may need removal of this test package before installation. Never remove TMD to install a preview.
- The unsigned owner build retains pk.tmd.weather, version code 16, Android 8+, target API 34. Its six permissions match the previous release. Only the owner with the original signing key can make a compatible update. Verify the signed package against the original SHA-256 certificate fingerprint f1280960e7c9f0c27beebb91fe2ce7eb91364e65668eb9461a382e760aaae856 before release. The signing key is absent. Keep signing material outside chat and Git.
- The web source runs with Node 24.24 and its supplied package lock. See web/README.md. Its download points to the last officially signed TMD 2.9.6 APK and labels it as legacy. A preview cannot replace that signed download. The QR and WhatsApp controls still point to https://tmd-rain-pk.workspace-296761.chatgpt.site. No public change has been made.
- The linked GitHub login was tammarjan94. The installation listed all-repository scope and zero accessible repositories. The site with a different slug, tmd-weather, is unrelated for release purposes. No remote push, new project, deployment or automatic job has been performed.
- Chromium tested the built worker and the APK's web assets with a simulated native bridge. Weather APIs were isolated in UI tests. Actual GPS, background jobs, external WhatsApp, Earth host, native document picker, widget pinning, permissions, upgrade on a handset and live provider availability still need device or deployment checks.

## What changed

Today opens by default. User-selected starting preferences and explicit notification links still work. The same seven tabs remain. Only Seasonal has the eight Sindh choices and no station-tool drawer. More retains the original cross-province data archive. The app still uses the existing WebView host and local scripts. Native code never downloads executable scripts from the issue feed.

The 2027 calendar defaults to Overall Sindh. Select the area at the top, then a year, season or month. The clock control lists stored editions. Use the header refresh to check a monthly NOAA release. Copy, PNG and PDF exports identify area, target, issue, input coverage and method. Monthly and named estimates are archived separately. Older device data under the legacy rainfallRevision key is left intact. It is not remapped onto the new district split. Published and local records should have separate backups because clearing app data or browser storage can erase local-only copies.

The new issue logic is shared in issues.js and region.js. Keep their Android and web copies identical. The main and map controllers differ by host. Use qa/regression.sh to compare the shared engines and run historical checks. TJ Rain 5.6, weather preprocessing, the three ENSO branches, reference calibrations and the frozen research ZIP remain byte-identical to the supplied files.

## Verification and next release

Read ops/METHOD.md, ops/OPERATIONS.md and evidence/. A correct seasonal category is different from an accurate rainfall total. All comparisons are retrospective. No live 90% claim is supported.

Build from the root with a Linux x86-64 host, Java 17 or 21, Python 3.12, Node 24, unzip and zip. The optional Android setup downloads checksum-pinned tools. For compilation and test commands see below. Preview signing requires openssl and keytool. The UI checks also need Python Playwright and a compatible Chromium binary in CHROMIUM.

~~~sh
python android/tools/setup-android.py
bash android/tools/build-unsigned.sh
bash android/tools/preview.sh
(cd web && npm ci && npm run build)
bash qa/regression.sh
node ops/replay.cjs
node qa/rollover.cjs
node ops/collect.cjs check
python qa/ui.py apk
bash qa/run-ui.sh
python qa/feed.py
(cd android && python region/verify.py)
~~~

Keep local checkpoints private. Verify the correct hosting identity and the owner signing chain separately. Future publication should use the original address after explicit authorization. A routine issue can then arrive through the data feed. Native features or a new rendering engine can require another APK.

# SWD Weather

**[Open SWD Weather](https://tammarjan94.github.io/SWD/)** · **[Download the Android APK](https://tammarjan94.github.io/SWD/SWD-3.0.0.apk)** · [Install on a phone](#phone-and-website) · [Live forecast status](https://tammarjan94.github.io/SWD/bulletin-status.json)

On 29 December 2026 the [first public GitHub deployment](https://github.com/tammarjan94/SWD/actions/runs/52378290055) verified the site, the January 2027 rainfall update and the signed legacy download. The [original website](https://tmd-rain-pk.workspace-296761.chatgpt.site) remains available separately.

## GitHub Pages

[SWD deployment guide](deploy/README.md) · [Actions](https://github.com/tammarjan94/SWD/actions/workflows/pages.yml) · [Forecast archive](https://github.com/tammarjan94/SWD/tree/swd-data)

The GitHub build creates the website and installable phone app together. The workflow checks new issues at 07:00 Pakistan time and records them separately from the code. Check both **build** and **publish** in Actions after a release. Only a successful publish changes the public files.

## SWD Wind 1.3

[Open Earth](https://tammarjan94.github.io/SWD/#earth) to search for a city, check wind at different heights or compare Analysis, Smart and Satellite. [Read the Wind guide](phone/WIND.md) for the map sources and limitations. Android builds with WindActivity open the original Earth Nullschool globe in a separate WebView. Web and signed SWD 3.0.0 installations use the shared SWD renderer.

## Phone and website

**Android APK.** Install [SWD 3.0.0](https://tammarjan94.github.io/SWD/SWD-3.0.0.apk) once. It opens offline and loads published web and forecast changes from GitHub Pages when online. **More → Automatic updates** shows the status. The app uses its own package and storage and can run alongside TMD. Native Android changes still require an APK update. See the [Android guide](phone/README.md).

**Web app.** On Android, open the GitHub Pages link in Chrome and tap **Install SWD Weather** under **More**. If needed, use **Add to Home screen** from the browser menu. On iPhone, use **Share → Add to Home Screen** in Safari. Reopen the web app online to receive updates. The native APK remains a separate installation.

### Earlier 2.9.7 packages and development history

- The preview APK installs alongside the official app using pk.tmd.weather.swdpreview and separate storage. Keep TMD installed. A temporary preview certificate was used. A separately built preview may need removal of this test package before installation. Never remove TMD to install a preview.
- The unsigned owner build retains pk.tmd.weather, version code 16, Android 8+, target API 34. Its six permissions match the previous release. Only the owner with the original signing key can make a compatible update. Verify the signed package against the original SHA-256 certificate fingerprint f1280960e7c9f0c27beebb91fe2ce7eb91364e65668eb9461a382e760aaae856 before release. The signing key is absent. Keep signing material outside chat and Git.
- The web source runs with Node 24.24 and its supplied package lock. See web/README.md. Its download points to the last officially signed TMD 2.9.6 APK and labels it as legacy. A preview cannot replace that signed download. The GitHub build and the next native build use the same Pages URL for the bulletin, QR and WhatsApp. The original release points to https://tmd-rain-pk.workspace-296761.chatgpt.site. The portable web directory keeps the release snapshot for offline tests. GitHub Actions reuses the issue logic from ops/hosted and generates the shared static bulletin.
- A linked 07:00 Pakistan time check refreshes the archive independently of open phones. The collector accepts only verified grids. The 1 April revision requires the archived March file. The 1 May final and subsequent December calendars require reviewed new inputs. No future final was issued during deployment.
- The live web client was checked in Chromium. The Android bridge destination and shared client code were checked at source level. Device-specific functions including GPS, permission prompts, upgrade and widgets still require a handset test.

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

GitHub history and author metadata are public. The original public address remains separate. A forecast feed update does not install a native app. A compatible Android release needs the original owner signature.

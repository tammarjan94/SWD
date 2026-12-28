# Reproduce the TMD 2.8 comparison

Use a working copy of the extracted TMD-2.8 directory. Run all commands below from that directory in Bash. The commands regenerate files in place. Keep the delivered archive as the reference.

## Offline calculations

This run used Python 3.12.16, Node.js 24.24.0 and GNU sha256sum. The compact replay uses only standard libraries. Read research/freeze.txt for the forecast decision rule and the one import rename. The checksums include the frozen script snapshot, the model adjustment, input fields and forecast output.

```bash
sha256sum -c TMD-2.8-Lab.apk.sha256
sha256sum -c results/unchanged.sha256
python3 research/inputs.py
node research/predict.js
sha256sum -c research/frozen.sha256
python3 research/development.py
python3 research/score.py
python3 research/diagnose.py
python3 research/report.py
node tests/check.js
```

The first two scripts project the 2.7 archive into a forecast-only table and generate 432 paired predictions. The score script reads the verification data and creates results/All-cases.csv, results/Group-scores.csv and app/assets/trials.json. The report script adds the archived daily totals to the standalone page. Regenerate the APK after changing any packaged asset.

The 288 development rows reuse the forecasts in the 2.7 distribution. The 144 later rows use the model stored in the APK. The later test should give 76 main hits and 69 trial hits. A local model change will invalidate the original prediction hash. Record a new experiment separately and preserve the original numbers.

## Compare against TJ Rain 5.6

If you have the supplied TMD-2.7.zip next to this directory, extract the original assets for an independent comparison. All writes below go to a new temporary directory.

```bash
baseline=$(mktemp -d)
unzip -p ../TMD-2.7.zip TMD-2.7/TMD-2.7.apk > "$baseline/original.apk"
unzip -q "$baseline/original.apk" 'assets/*' classes.dex -d "$baseline/app"
node tests/daily.js "$baseline/app/assets"
for name in engine.js weather.js rainfall.js outlook.js weekly.json; do
  cmp "app/assets/$name" "$baseline/app/assets/$name"
done
cmp app/classes.dex "$baseline/app/classes.dex"
```

The daily test checks 96 synthetic weather packets covering 768 three-hour windows. Matching results establish regression consistency only. They do not measure actual daily rain accuracy.

## Browser checks

The included tests used Python Playwright 1.62.0 and a Chromium headless executable. Set CHROMIUM to the absolute executable path if the default Playwright browser is unavailable. By default test screenshots go to /tmp. Set SHOTS to an existing directory to change the destination.

```bash
python3 tests/report.py
python3 tests/browser.py
```

The app test reads the signed APK, checks the packaged assets and serves them on an intercepted local test origin. The report test opens the file directly. Neither test contacts live forecast services. See results/device.txt for the separate Android checks.

## Optional refresh from public archives

These steps use curl, NumPy 2.3.5, SciPy 1.17.0, rasterio 1.5.2 and netCDF4 1.7.6. The original raw downloads occupied about 630 MiB. Only the samples are bundled. Newer downloads may have revisions or become unavailable. Use empty destination directories for a fresh download. The download scripts reuse existing files.

```bash
python3 research/download.py ../raw
python3 research/sample.py ../raw
python3 research/inputs.py
node research/predict.js
sha256sum -c research/frozen.sha256
python3 research/observe.py ../verify
python3 research/verification.py ../verify
python3 research/score.py
python3 research/diagnose.py
python3 research/report.py
node tests/check.js ../raw "$baseline/app/assets"
python3 tests/browser.py ../raw ../verify
python3 tests/months.py ../raw
```

This sequence assumes the baseline variable above is still set. Each NOAA issue has three NetCDF files. The sampling script checks their axes, units and dates and records file hashes in research/fields.json. The original 2.7 histories, index arrays and 2021–24 daily values stay fixed. Verification checks 2024 overlap before producing 2025–26 monthly totals. The full browser test simulates dates and network responses using these downloaded files.

## Build the Android package

The supplied 2.7 package provided a compiled shell. app/classes.dex and app/resources.arsc are compiled files. app/AndroidManifest.xml is the original binary manifest template. The editable forecasting and interface source is in app/assets. No original native project or private signing material is included.

Use Android SDK Build Tools 34 with a compatible Java runtime. Put aapt, zipalign and apksigner on PATH. Supply TMD_KEYSTORE as the absolute path to your own keystore, TMD_ALIAS as the alias and TMD_PASSWORD through the environment. The script expects the key and keystore to use the same password. Keep credentials outside this directory.

```bash
bash build/build.sh trial
sha256sum -c TMD-2.8-Lab.apk.sha256
```

Trial builds use pk.tmd.monsoonlab with version code 10. The APK in this archive has a separate test signature. A local build signed with a different key cannot update it. Use a separate test profile or emulator for your builds and retain your own signing key. Back up any prospective trial logs via CSV before changing installations.

The release option is for the original maintainer. It retains pk.tmd.weather and validates the original certificate fingerprint before copying a signed file to the output path. It was not used to produce an update here. Build timestamps, tools and signatures affect the binary hash. Validate the model and forecast hashes separately.

# TMD 2.5 for Android

The package is pk.tmd.weather, version code 7. Extract the release ZIP and install TMD-2.5.apk over TMD 2.4. Keep the existing app data. Use Android 8 or later and an up-to-date Android System WebView. The app uses the same signer as 2.4. It requests no additional permissions. TJ Rain is a separate installation.

## What changed in 2.5

The rain outlook combines a point and regional history, analogues, CatBoost and logistic regression. Weights differ by season and forecast lead. Available NOAA NMME anomalies can adjust June–September probabilities one to five months ahead. Offline estimates use the local ensemble if the required indices are available. The app shows historical frequencies when the inputs are incomplete. A three-month outlook preserves the sequence of all three months in each historical year.

Open Seasonal, choose a location, select a month and open Review. Compare 2.4 to 2.5, including misses, false alarms and the historical accuracy of wetter calls. The comparison uses the highest of three probabilities. Close calls remain in the score. Select Systems for wet-day and heavy-day scenarios. The underlying TJ Rain 5.6 code is unchanged.

Read docs/current/Research.html and open docs/current/Miss-Explorer.html for the evidence and limitations. The latter works offline. The original 2.4 research baseline is in research/v24. The new sample is retrospective and has no fresh 2025+ results.

## Seasonal forecast

Open **Seasonal**. The research location defaults to the nearest point within 85 km of the main location. Use the seasonal selector to inspect another point without changing the main weather screen. Distant locations get a coarse 2.5° global climate reference and available external model departures. The trained model covers 18 Pakistan points only. Calendar periods use Pakistan time.

- **12 months** covers the current calendar month and the next eleven. Tap a month to update the briefing and charts. The current month shows a reference because the month is in progress. A temperature and a rain adjustment have separate checks. A grey or reference result means there was insufficient support for that adjustment.
- **3-month seasons** offers ten overlapping periods. Precipitation is a three-month sum. Temperature is the unweighted average of the three monthly means. Start-month diagnostics are marked.
- **30 days** gives a local probability of at least 10 mm during the next 30 days, four weekly chances of at least 1 mm and a separate ECMWF comparison when available.
- **Outlook** contains the English summary, scenario ranges and nearby historical patterns. Use Copy text, PNG or PDF. A file save opens the Android document picker. Nothing is posted automatically.
- **Charts** includes selectable rain, temperature, anomalies and driver series. Move the slider or tap a column. The SST map has a separate historical slider. Driver records are dated. Future MJO phases are never filled in.
- **Drivers** shows the historical relationship with the selected point, period and lead. Compare the eight MJO phases and weak periods at five offsets. The index archive links to the charts.
- **Maps** shows individual research points without interpolating village-scale detail. Tap a marker. **Systems** separates the winter corridor, summer lows, historical wet weeks and hazard context from the existing live tracker.
- **Models** compares departures from different baselines. ECMWF data loads when available. From the 8th, the app can load a roughly 3 MB NMME precipitation field for relevant forecast months. The selector can load all four NOAA fields, about 11 MB per issue. December 2026 CPC point values are bundled. This build has no licensed UKMO feed. The 24-hour forecast, 7/14-day guidance, two-hour storm tracker and 72-hour system viewer remain available.
- **Review** shows performance by point, month, lead, season and region. It also stores changes in monthly estimates locally. The app checks for complete ERA5 months when you revisit the tab, after a reporting delay. It cannot log forecasts on days it never runs. Clearing saved places and weather also clears the seasonal database.
- **Analyst** uses an offline intent classifier and evidence-driven templates. It can explain the selected outlook, compare models, highlight analogues and discuss changes. It does not host a general-purpose generative assistant.

## Files and checks

The complete analysis is in [Seasonal research](docs/current/Research.html). All source files, the public TMD certificate and the research tables are included. Credentials and downloadable SDK files are excluded. Current test outputs live in docs/current. Earlier TMD documents remain under docs with their original release context.

Run from the extracted TMD-2.5 folder with Linux, Java 17 or 21, Node 20+, zip, unzip and Python 3. The setup script downloads checksum-pinned Android tools and API 34.

```sh
sha256sum -c SOURCE-SHA256SUMS
python3 tools/setup-android.py
node checks/smoke.cjs
node checks/systems.cjs
node checks/regional.cjs
node checks/earth.cjs
node checks/analyst.cjs
node checks/outlook.cjs
node checks/reconcile.cjs
python3 checks/probability.py
bash tools/build-unsigned.sh
```

For the original engine checks, set ORIGINAL to TJ Rain 5.6 work56/app/assets/index.html. The UI checks use Playwright with CHROMIUM pointing at a current Chromium binary. They replay local responses with a simulated Android bridge.

```sh
node tools/extract.cjs "$ORIGINAL"
node checks/parity.cjs "$ORIGINAL"
python3 checks/season_ui.py "$NEW_APK"
python3 checks/earth_ui.py "$NEW_APK"
python3 checks/release.py "$PREVIOUS_APK" "$NEW_APK"
```

The unsigned output cannot update an installed release until signed with the matching TMD key. The release verifier expects the official TMD 2.4 and 2.5 signed APKs.

## Research reproduction

Start with a new copy of the released source. The default verification uses saved local tables, needs no signing files and never requires external weather downloads. The primary baseline under research/v24 was extracted from the retained TMD 2.4 source ZIP with SHA-256 a6e4443240c922ba325e419ad177d61084a81a358b4638626b75a6b8760200b1. Its own report is historical. Use these instructions for the 2.5 code.

The commands below rebuild the forecasts from the included seasonal inputs, lead-specific model exports and frozen weights. Install the packages in research/requirements.txt for the full pipeline. Use Python 3.12 and Node 20 or later. The UI checks use a current Playwright-compatible CHROMIUM executable.

```sh
node research/evaluate.cjs
node research/review.cjs
python3 research/diagnose.py
python3 research/explorer.py
python3 research/audit.py
python3 research/amount.py
python3 research/events.py
python3 research/report_tables.py
node checks/reconcile.cjs
python3 checks/probability.py
python3 checks/explorer.py
```

For a complete refit, run the following before the forecast rebuild. The model selection tables use the 2011–19 block. The 2020 bridge and previously seen 2021–24 results are reported separately. Minor numerical changes across platforms and library versions are possible. The large trial arrays live in out and are disposable.

```sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2
python3 research/learn.py
python3 research/export.py
python3 research/trials.py
python3 research/stack.py
python3 research/borrow.py
python3 research/finaldesign.py
python3 research/windows.py
```

- Full comparisons are in research/paired.csv.gz. The separate files misses-2737.csv, missed-months-285.csv, false-alarms.csv and regressions.csv include the affected rows. Top category is coded 0 below, 1 near and 2 above. Leads are elapsed calendar months. Issue month refers to publication of the relevant inputs, after the monthly release where applicable. The service does not reconstruct the exact day or hour of past index releases.
- Regional boundaries refer to the point groups in regions.csv. The 18 retained IDs omit 3 and 9. The WD, low, tc and joint fields denote proximity only. Time is PKT for hourly catalogue positions and ERA5 calendar days. Satellite products retain their own reference periods. Blank satellite fields indicate missing coverage. The 5.6 sampled frames are not continuous monthly coverage. The app has no access to the user's separate TJ Rain test database.
- For each 2.4 miss, old_reason records the old forecast branch. The current and old hits, probabilities, class thresholds, physical context, lagged inputs and satellite checks remain separate. The changes file is the change column of paired.csv.gz. Activity columns in the miss and monthly ledgers are verification only.
- The early-nmme archive and counts.csv.gz are already reduced. To repeat extraction, run cpc_history.py and systemdays.py from the parent folder containing raw/ and TMD-2.5/. Input locations and hashes are in grib-sources.tsv and source-urls.tsv. The older retrieval helpers expect those external archives. The public originals are not bundled. Do not mix later local observations into these tests.
- The report and offline explorer are under docs/current. For the standalone report, render research/REPORT.md with Pandoc HTML5 and keep the explorer relative link. Release packaging uses a local sibling link. The regression and miss ledgers use the published five-decimal forecast log. The displayed hit totals and scoring retain the original unrounded probability ranking.

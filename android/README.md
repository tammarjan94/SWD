# TMD 2.9.6 for Android

28 December 2026  ·  pk.tmd.weather  ·  version code 15  ·  Android 8 and later

## Install

Open the signed TMD-2.9.6.apk at the top of this distribution and choose **Update**. Keep the installed copy and its local data. If Android reports a signature conflict, check that the installed app is the original TMD release. The older standalone Lab package has a different ID and separate storage.

## Using Seasonal

The original seven-tab weather interface now opens its existing **Seasonal** tab by default. A saved preference for Weather still takes precedence. Tap the name next to the location pin to change the forecast region. This choice is saved separately from the city used by Today, Forecast, Maps, Storms, alerts and widgets.

- **2027** opens the complete calendar. Choose Full year, Seasons or Months. Tap a rainfall row to inspect a month. Winter covers January and February, pre-monsoon March through May, monsoon June through September and post-monsoon October and November. December has its own monthly outlook.
- **2012–2026** opens the frozen R5.3 monsoon replay within the same tab. Select one of six Sindh subregions and tap the year. Choose Monsoon or June, July, August or September. The source button changes the reference. Use Shared forecast to assess one identical regional estimate against multiple references. Source-specific mode reproduces the separately calibrated historical comparisons.
- **Historical accuracy** shows the number of correct categories, sample size and mean absolute error in mm for the selected comparison method across the six regions. Missing reports stay unscored. Negative error means the estimate fell short of the observed amount.
- **Refresh** checks for the preceding month's NOAA NMME rainfall field for a 2027 target. This optional operation requires internet access. A validated update can be viewed next to the original monthly issue. It leaves seasonal totals and archived replays unchanged.
- **Copy brief, Save PNG and Save PDF** use the original Android clipboard and document picker. Regional exports show the underlying issue and period. The map highlights a geographic selection. Its colour does not measure rain.
- **Local forecast tools** expands the existing point model, charts, maps, 30-day guidance, systems, model comparisons, analyst and review on the same tab. Its optional station selector is under Local data source. Open the original multi-province data archive under **More** for the older backtests, exports and launch preference. The archive is also the existing recovery view if Android System WebView cannot start.

## Interpreting the numbers

The December 2026 calendar outlook and the 1 May R5.3 replay have different lead times and methods. The 2027 monsoon outlook uses NMME guidance for June through August. September uses history. The calendar includes historical estimates through December. Temperature anomalies apply only to the months with model data. The December model predicts a probability-weighted mean and a leading rainfall category. The mean can fall outside the leading category. The category weights are not accuracy measures. Every period is estimated independently in that model, so its monthly amounts can differ in sum from the seasonal estimate.

The frozen May model uses a seasonal total and four matching monthly shares. Its primary source-specific run reproduces the original R53 analysis, including misses and the separate calibration for each dataset. R53 was a research candidate that did not beat all earlier benchmarks. The published archive retains R5 and R5.2 as comparison methods. This release freezes the requested replay without changing those research decisions. It makes no claim of prospective 90% accuracy.

There is no 1 May 2027 R5.3 issue in this build. Issuing one requires the April 2027 model data and the next verified parent forecast bundle. The monthly refresh does not perform that step. The two issue types are deliberately labelled separately in the interface.

## Source and verification

See [Regional implementation](region/METHOD.md) for the model freeze, geographic split, input provenance and reproduction steps. [Release checks](region/TESTS.md) describes tests on this build. Earlier documentation, code and data are included for continuity. The README files and checks named after earlier versions describe those versions.

Build the unsigned app with a Linux x86-64 host, Java 17, Node.js, Python 3, zip and unzip.

~~~sh
python3 tools/setup-android.py
bash tools/build-unsigned.sh
~~~

The optional setup downloads pinned Android SDK and Eclipse compiler files. Existing installations can set BT to the Android build tools directory, JAR to android.jar for API 34 and ECJ to the compiler jar. The unsigned output goes to out/TMD-2.9.6-unsigned.apk. Only the signed distribution can update the installed release without a matching private certificate. Signing credentials are excluded.

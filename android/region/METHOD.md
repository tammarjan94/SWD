# Regional implementation

## One interface, two issue dates

The original Seasonal section in app/assets/index.html remains the only seasonal tab. main.js calls Seasons.open in the existing weather host. region.js draws the area forecast inside that section. season.js retains the local tool set under an inline disclosure. The city selector and region selector have separate storage keys. Opening Seasonal no longer redirects to the native archive. The Android package, origin, launch component, six permissions, API levels, seven navigation entries and signing identity have been retained. TJ Rain 5.6, its input processing and the original point-model calculations are unchanged.

## Frozen 1 May runs

The original [R5.3 handover](provenance/Sindh-R5.3-Handover.zip) is stored without modification. Its README, protocol, methods, input archives, verification files, parent releases and code travel with this project. Its SHA-256 is recorded in verify.py. The signed app contains the issued predictors, compact parameters and observations required for the interface. It does not contain a copy of the research ZIP.

1. The annual training window is the same as the original model53.py. freeze.py exports the existing R5 base, timing and peak alternatives, class thresholds, phase, Ocean, Rain and Land predictors and the recorded method choices for each issue. No parameter search was performed for this release.
2. For each year, the original ridge kernel is represented by equivalent shared, phase and calendar-month slopes. The shared term has intercept coefficient 0.35. Matching-group interaction and intercept coefficients are 0.65 and 0.33. The penalty is 3 for a season and 6 for a month. Fitted means and scales use preceding seasons. The first three issues use the uncorrected parent. The original past-validation choices are retained.
3. frozen.js evaluates the slopes on the device. The seasonal adjustment is constrained to the original class. Monthly weights are normalised after the selected timing adjustment. The shared option transfers the ERA5 donor correction and monthly shares onto the common baseline. It is an alternative comparison, not an extra observation.
4. The verification layer is stored in verification.json and is not a parameter to the forecast function. The comparison fixture lives outside the application. Forecast errors equal forecast minus reference. Gauge 41749 lacks September 2022, so the affected monthly and seasonal verification are blank. The other available months are scored.
5. The seasonal hit rate measures the below, near or above-normal category. It does not measure millimetre agreement. R53 redistributed amounts without changing R5 seasonal class labels. The 15 seasons and correlated regions are a development sample. The figures do not establish prospective skill.

## Regional calendar

The 2027 calendar retains the original 24-area data, including the older combined Lower Sindh area for compatibility with the native historical archive. The visible selector replaces that combined group with two non-overlapping areas. The result is 25 selectable geographies, including province totals for Sindh, Punjab, Khyber Pakhtunkhwa and Balochistan. Six Sindh subregions link by name to the original R5.3 regional samples. Sample-point forecasts are not continuous areal reconstructions.

The district unions use [WFP Pakistan administrative boundaries via HDX](https://data.humdata.org/dataset/cod-ab-pak), September 2024, adapted under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). The lower inland group comprises Hyderabad and Tando Muhammad Khan. The coastal group comprises the remaining districts of the original lower group, including Badin, Sujawal, Thatta and the Karachi districts. These groupings are for rainfall analysis. District boundaries are simplified for display. A gauge cannot represent every location inside a region.

split.py verifies the original boundary archive and raw NOAA and GPCC file hashes, rasterises at 0.01 degrees and checks that the two groups reconstruct the old NOAA and GPCC weights. split.json includes the two new district outlines, weights, December 2026 predictors for the first eight months, the 1981–2010 GPCC reference and required analogue months. calendar_data.py uses the preserved annual model to generate their 34 outlooks and verifies all 408 original estimates. See [the parent method](../annual/METHOD.md) for source URLs, historical tests, limitations and reference definitions. The optional raw reconstruction takes the checked admin.zip, GPCC and CPC files listed by the annual source manifests. Full global grids are excluded except the December NMME precipitation fixture used for testing the refresh parser.

## Reproduce

Use Python 3.12, the pinned requirements from the R5.3 archive and Node.js 18 or later. The reference run used Node 24.24.0. From the project directory, run the following commands.

~~~sh
python3 region/verify.py
node region/checks/replay.js
node region/checks/calendar.js
~~~

The first command verifies the research ZIP, extracts it to a temporary directory, reissues the 15 years, runs verification, rebuilds the mobile assets in temporary storage and compares the release files. Add --quick to omit the original diagnostic rerun. Numerical comparisons use unrounded amounts. No network connection is required with dependencies installed. For optional raw geography regeneration use the additional dependencies and download instructions in annual/METHOD.md, then run the following.

~~~sh
python3 region/split.py /path/to/checked/raw/files
python3 region/calendar_data.py
~~~

For individual research changes, use the unmodified archive's reproduction instructions and run python3 region/freeze.py /path/to/Sindh-R5.3-Handover against the verified, unpacked issue. This last command is a build step that writes the mobile inputs. The benchmark version and numerical fixtures should only be changed deliberately in a new release.

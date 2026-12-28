# TMD regional study • methods and replay

## Geography and rainfall

Districts are grouped once and exclusively in data/Districts.csv. The names of the 20 sub-regions are TMD conventions. They are not official meteorological zones. Sindh separates the Mirpur Khas division from the East grouping, separates the delta and coast from the northern belt and assigns western-bank districts to Western Sindh. Punjab, Khyber Pakhtunkhwa and Balochistan have their own partitions. The Islamabad Capital Territory, GB and AJK are outside the four requested provinces.

Boundaries adapted from WFP CO Pakistan, [Pakistan administrative boundaries on HDX](https://data.humdata.org/dataset/cod-ab-pak), dataset date 11 September 2024, December 2026 snapshot, [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). [Source archive](https://data.humdata.org/dataset/a64d1ff2-7158-48c7-887d-6af69ce21906/resource/65ca8eca-f530-41c7-ba74-460881fc66eb/download/pak_admin_boundaries.geojson.zip). The extraction checks the exact file hash before using feature ordinals. TMD grouped, rasterised and simplified the boundaries. The source does not endorse the groupings. The coverage follows this particular district snapshot.

The 0.01° subcell centre in each footprint receives a spherical surface area weight. Fractional native grid cell weights are the sums of those weights. Missing cells are omitted only from their spatial denominator. Each province combines the unnormalised area weights of its five regions before the rainfall average and category. Map contours use simplified exteriors and centroids are display aids. The NOAA forecast resolution is 1°. Small areas can share cells, especially in GPCP. Region count is not an independent sample size.

Every reference has its own 1981–2010 distribution for each area and month or season. Sum the relevant area monthly totals within each year, then take linear quantiles at 1/3 and 2/3. Equality is Near. This retains the TMD three-class question. The Grand Weather Alliance panel's station-based 1991–2020 departures and five classes answer another question. A regional signal in mm is an anomaly against the forecast provider's model climate. It is not an observed total. The CSV weighted mean is the sum of the three GPCC within-class historical means times the three class weights. It can fall in a different tercile from the class with maximum weight.

## Inputs

- [NOAA CPC NMME](https://www.cpc.ncep.noaa.gov/products/NMME/) and [issue archive](https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/). Files are indexed by issue year and month with directory suffix 0800. File creation dates define the displayed vintage. The 41 issues cover May–August 2019–26 and December 2018–26. data/members.sha256 lists 263 individual model means. Related means are not independent ensemble members. The five December 2026 rain means cover three families. The 2027 bulletin uses the NMME aggregate and displays the five constituent means separately.
- [DWD GPCC Monthly analysis, v2025, 0.25°](https://opendata.dwd.de/climate_environment/GPCC/GPCC_Precipitation_Analysis_Monthly/Version_2025/025_degree/). Primary verification uses a gridded gauge analysis. It is not a complete collection of verified station totals. The latest analysis can change with updates.
- [CHIRPS version 3](https://www.chc.ucsb.edu/data/chirps3) and [COGs](https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/cogs/), 0.05°. [GPCP monthly precipitation, NOAA PSL, Boulder, Colorado, USA](https://psl.noaa.gov/data/gridded/data.gpcp.html), 2.5°, multiply mm/day by actual days in the calendar month. These blends contain satellite and gauge information and may share underlying observations. They are separate checks and are never combined by majority vote.
- [Niño 3.4](https://psl.noaa.gov/data/correlation/nina34.anom.data), [DMI](https://psl.noaa.gov/gcos_wgsp/Timeseries/Data/dmi.had.long.data), [PDO](https://psl.noaa.gov/data/correlation/pdo.data) and [Bureau of Meteorology RMM](https://www.bom.gov.au/clim_data/IDCKGEM000/rmm.74toRealtime.txt). Historical snapshots may have been revised since issue time. Context only. Monthly archive values lag the issue month by two months. RMM uses the last day of the preceding month. Missing readings stay missing. data/archive/mjo contains only these 41 dates.
- User-supplied Grand Weather Alliance, Sandhu Raza, Monsoon 2024 Forecast, second edition, 25 May 2024. Chapters 2, 4, 5 and 6 and the station appendix informed the structure. The app's Method page distinguishes individual perspectives. No expert's 2024 values were transferred into future years. This is original TMD analysis.

## Forecast routes

The archive uses five distinct windows. Cases for different windows may overlap. Never add them together as one score.

| Code | Issue | Target | Historical cases including four provinces |
| --- | --- | --- | ---: |
| multi | Previous calendar month | June, July, August or September, model families | 576 |
| roll | Previous calendar month | Same four months, NOAA aggregate | 576 |
| may | May | June through September total | 144 |
| dec | December | Following June through August total | 144 |
| early | December | Following June, July and August separately | 432 |

Each test case uses the corresponding archived forecasts. Previous calendar month can mean less than 30 days. Type multi adapts the archived research/experts/model.py design to local area means. The original broad province boxes, north and south boxes and geographic weighting are kept. Each model family receives one weight after averaging related models. Area latitude is the weighted mean NOAA cell latitude. The original fit uses L2 penalty 24. Separate deficit, magnitude and surplus equations use spatial contrasts, family direction, disagreement and moisture-corridor rainfall. The browser code in src/groups.js agrees with the original Python calculations adapted in src/bridge.py. The control averages archived 2.9.1 raw forecast probabilities within province and takes the first maximum. The multi route is the continuity comparison and performed better in this archive than roll. Neither has been prospectively selected.

The other four windows use separate fits to NMME guidance. The three binary logistic equations for each window take the historical GPCC class log odds as offset. Feature designs and regional corridor pairs are in src/engine.js. Scale local and province anomalies by 12 times the number of months plus 0.22 times historical mean rain. Scale adjacent rain boxes by box-specific constants times the number of months. Clip scaled rainfall to ±2. Above uses positive-direction quantities and a positive local–corridor interaction. Below uses negative-direction quantities and a deficit interaction. Near uses magnitudes, within-province variation and opposing signals. Forecast 2 m temperature, two ocean surface boxes, the Niño 3.4 box and a west-minus-east Indian Ocean gradient enter in bounded form. Coefficients can adjust either way. Each equation uses a fixed L2 penalty 40 about the small directional initial coefficients in src/train.js. The labels of 20 areas, with one equal vote each, train the models. Province labels are never added as extra training examples. For provinces the local and parent features coincide. This is shared evidence and does not imply independent measurements.

The region definitions and rainfall boxes are hypotheses. They do not detect winds or track a low. The two corridor rain fields are proxies. The temperature fields are forecast near-surface anomalies, not official ENSO or IOD indices. data/boxes.json gives the geographic boxes. Temperature proxies use fixed spatial support from the earliest December surface field plus a physically bounded valid-cell mask at every lead. A parser cross-check identified older temperature fill values such as −999. They were excluded and all aggregate fits and outputs regenerated. The family rainfall calculations are unaffected. Spring guidance and 200 hPa height differences are context only. An upper-level height anomaly cannot determine the exact position of the Tibetan High. The absence of a given circulation field never becomes a claimed observation.

For each fitted model, apply the logistic function to each class's linear predictor and normalize the three results to sum to one. The maximum gives the call. The class weights have not been independently calibrated. The factor table explains the difference of the two largest pre-logistic scores, term by term. A positive value supports the winner against the runner-up. It does not establish physical causation. The family score uses rainfall only. Other fields alongside it are context and can have a different issue day within that month.

Train from 2019 to the earlier of the previous target summer and 2024. Earlier validation years informed development and the recent seasons were already visible. This is a retrospective test. The December 2026 snapshot is a future forecast. Keep the relevant dated CSV and exact source inputs externally for a subsequent independent evaluation. Do not change the region definitions, thresholds or coefficients midway through a season. Evaluate every area and lead, including misses. Report coverage and separate scores for provinces and zones against all products, the constant-category checks and proper probability scores. No 90% target or operational promotion was achieved.

## Replay

Run from regional with Python 3.12, NumPy, SciPy and Node 24. The application itself needs only a browser.

    bash src/replay.sh

This regenerates fits, tables and the portable HTML from the compact inputs without network access. Use a working copy to preserve the delivered hashes. The bulletin uses ReportLab and Lato Regular/Bold. Set LATO_DIR to a directory containing Lato_400Regular.ttf and Lato_700Bold.ttf. Set CHROMIUM for Playwright if using an external Chrome binary. Optional render and interface checks use PyMuPDF, Pillow and Playwright.

    python src/report.py
    python src/render.py /tmp/tmd-pages
    python src/test_ui.py /tmp/tmd-ui

Source extraction additionally needs rasterio, shapely 2, netCDF4 and curl. Place the pinned district ZIP as admin.zip in a work directory. Place the listed GPCC gzip files, NOAA grids, and GPCP as gpcp.nc in that directory or additional directories. data/sources.sha256, data/members.sha256 and data/gpcc.sha256 list the file hashes and public URLs, with z200 only where available. The historical CHIRPS reader can use full COGs locally or byte ranges. If a range request fails, place the entire named COG in WORK and rerun the reader. data/chirps-slices.sha256 hashes the extracted NPY windows. Web archives can change. For historical numerical replay use the included compact data.

    python src/geometry.py "$WORK"
    python src/gpcc.py "$WORK" "$RAW"
    (cd "$WORK" && python /absolute/path/to/regional/src/chirps.py)
    python src/extract.py "$WORK" "$RAW"
    python src/multi.py "$WORK" "$RAW"
    bash src/replay.sh
    node src/verify.js "$WORK" "$RAW"

The two extraction scripts accept more than one raw directory. Unmodified 2.9.1 directory listings cover the original May–August model inventories. December listings are in data/archive. Browser checks with WORK unset use the compact archive and UI. The release tests also ran actual NetCDF import comparisons. See checks/*.txt for the saved logs.

The Backtest and Outlook CSVs include model terms in log-odds units and unrounded classification outcomes. Blank columns mean the term or reference does not apply. Scores.csv gives all periods, areas, constant baselines and Brier scores. Area-291.csv uses class codes 0, 1, 2 for Below, Near and Above. Province-control.csv gives paired cases. Test scripts compare all rows in the Python adaptation and browser family design and re-evaluate every reference cutoff, historical classification and score numerator.

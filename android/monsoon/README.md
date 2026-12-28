# Next-month monsoon study

The main decision is the most likely of three rainfall categories at a Pakistan sample point. This is distinct from the weighted mean rainfall amount, a storm warning or a forecast for a particular village. The reference remains the same 1981–2010 local calendar-month distribution as TMD 2.6. June through September are the four target months. Each pair uses the preceding calendar month as its issue. A lead of one can be substantially shorter than 30 days. CPC forecasts are filed under the nominal eighth of the issue month. Actual release dates can vary. Reanalysis and ocean indices can be revised. These replays do not reconstruct exact data vintages or an as-of timestamp.

## Results

Of the original 168 misses, 28 were recovered and 140 remained wrong. Of the 120 original hits, 101 survived and 19 were lost. Of 69 changed categories, 22 changed between incorrect alternatives. The score rose from 41.67% to 44.79%. The 90% target would require 260 correct. All original cases remain scored. There were 40 opposite-tail errors, previously 52. Above-normal false alarms increased from 41 to 47 while above-normal misses decreased from 79 to 64. The Brier score decreased from 0.65009 to 0.64776. This is the mean of the sum of three squared probability errors. The mean absolute rainfall error barely changed, from 41.31 to 41.28 mm.

| Sample | Cases | 2.6 hits | 2.7 hits | Fixed | Lost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Sindh | 64 | 26 | 35 | 10 | 1 |
| Punjab | 64 | 24 | 18 | 4 | 10 |
| KP | 80 | 33 | 33 | 8 | 8 |
| Balochistan | 80 | 37 | 43 | 6 | 0 |
| Shadi Palli | 16 | 4 | 8 | 4 | 0 |
| Lahore | 16 | 5 | 2 | 1 | 4 |

Regions have unequal numbers of correlated points. Point results describe only 16 months. The provincial results cannot be combined with the city rows. The largest loss is below-normal detection, 44/84 → 29/84. Above-normal detection rose from 38/117 to 53/117 and near-normal hits from 38/87 to 47/87. A warning about Punjab and dry months appears in the app. The update does not use geographical exceptions chosen on the reviewed cases.

The review was not blind. The team examined the 2.6 outcomes before developing this revision. We chose the 2.7 formula on the earlier period and then replayed the later years with it. Grouping by whole year, the gains were +2, +2, +6 and −1 out of 72. The four-year resampling exercise in the HTML includes zero. A higher retrospective hit count cannot establish future skill. The 2025+ site outcomes are excluded. Cumulative performance should be assessed on first-issued, previously unseen months. Archive-based comparisons should include the issue timestamp, provider release information and the frequency of missing inputs.

## Attribution and physical checks

- 79 of 168 misses concerned a wet outcome. Local NMME departures had the wrong sign in 34, while the other 45 had positive guidance but an insufficient final category ranking. This is an attribution of model behaviour, not proof of a meteorological cause.
- 62 of those 79 had more wet days than usual. In 36 the highest day alone was large enough that its removal would change the category, compared with seven of the 38 correct wet calls. The counterfactual holds the original thresholds fixed. No day is removed for actual scoring.
- Of 70 point-months with a nearby monsoon low, the catalogue contained 22 distinct tracks, represented by 129 site-month-track combinations. 34 point-months involved a track with an earlier observation in the 10–23°N, 82–95°E box. Classification improved from 14 to 18 hits on these 34. Points from the observed portion of the catalogue only were used. The box includes land. It neither establishes a genesis basin nor predicts a landfall. A track passing within 400 km need not produce local rainfall. The western disturbance radius was 650 km inside the existing regional study domain. Tropical cyclone positions use a 400 km radius.
- Daily post-event summaries use local wet days of at least 1 mm, consecutive runs, episode concentration, track proximity and overlap, and available BoM RMM indices. Weak MJO amplitude is coded 0. The earlier northward OLR diagnostic stops at the end of 2022. The available Lee BSISO record has its last complete month in May 2013. Unavailable fields remain missing. The daily RMM index uses the provider’s date.
- The per-region driver study compares a single factor from the month before issue with a later fixed-calendar-month rain index. Within a point we subtract the 1981–2010 mean and divide by its standard deviation with a 0.1 mm floor. We average these standardized values across the sample points in each province. We take Spearman correlations on the two time blocks separately for ERA5 and GPCP. At least eight paired years and variation on both axes are required. Only 31 of 480 comparisons had all four coefficients above +0.1 or all four below −0.1. Another 80 had missing or insufficient data. The remaining 369 were weak or unstable. The diagnostic includes fields that may be delayed operationally. No release-time weight is inferred from the sign test. There is no adjustment for multiple testing and no significance claim.

## Selected adjustment

The original 2.6 probabilities already include point-level NMME guidance where available. The new calculation is restricted to the 18 study points, lead one, single target month, June–September and valid underlying inputs. It does not consume case observations.

The lagged ERSST v5 vector includes Arabian Sea (15–24°N, 58–72°E), Bay of Bengal (10–20°N, 82–94°E), tropical Indian Ocean (20°S–20°N, 40–110°E) and western minus eastern means (10°S–10°N, 50–70°E and 10°S–0°, 90–110°E). We use unweighted means of valid cell centres. The last term is a temperature difference, not the published DMI. Training standardizes features within each calendar month on 1981–2010 values and clips at 2.5 standard deviations. Responses are centred class indicators, 40% point response and 60% spatially pooled with exponential distance weighting over a 340 km scale. Ridge regression with penalty 1.5 times the number of observations uses all four months for shared coefficients. Inference multiplies each class response by three and clips the log adjustment at ±0.25.

CPC provides an issue-specific 1° precipitation anomaly in mm/s. The parser verifies axes and converts using the target month length. The regional term blends 75% local signal, 12.5% Arabian Sea (14–23°N, 57–71°E) and 12.5% Bay of Bengal (10–21°N, 83–93°E). Divide this by 65 mm, subtract the original local log tilt and limit the difference to ±0.16. Apply the negative of this increment to the below class and the positive increment to the above class. Exponentiate the two components together, multiply by original probabilities and renormalize. Reweight the historical monthly samples to preserve the conditional amount distribution. Missing SST or regional guidance removes only the respective correction. Neither missing source is a rain observation. An unavailable base model keeps reference mode.

The 2011–20 screen included 192 model or regional guidance configurations, 306 physical alternatives and 180 two-basin combinations with some overlap. The selection script requires positive hit gains and lower Brier scores in both halves, with no net increase in wet misses, wet false alarms or reversals. It takes the largest smaller-block gain, then lower overall Brier. The resulting fixed choice gained 15 and 6 hits in the two halves, 320 → 341 in 720 cases overall. It improved in only five individual years and lost three cases in 2020. Development used the rounded 2.6 ledger as a screen. The final counts come from the JavaScript replay. This is a large search on limited history. The 2021–24 comparison cannot be presented as independent validation.

## Verification data and files

Day- and hour-level evidence is kept separate from predictors. The local series uses Pakistan time. NOAA and NASA daily products are labelled by UTC date, a five-hour difference. The NASA GIBS IMERG daily layer is a rendered precipitation-rate image. The archive did not echo the requested date in the response. Visible shading is a positive display signal. Blank pixels mean no visible shading or missing coverage. No exact depth is recovered from a colour. The corresponding EUMETSAT display layers were requested at four times on the peak date per site in 2023–24, with matching server time required. IR108 greyscale is not calibrated temperature. These frames cannot resolve every local storm or distinguish every bypass from dissipation. Neither a cloud nor a blank satellite pixel establishes whether rain reached a village.

- **cases.csv** has one row per site and target. Categorical values are 0 below, 1 near, 2 above. Old means 2.6, new means 2.7. The observed field is ERA5, never a gauge. The assessment column describes 288 decisions. Amount classes of CFS and NMME are illustrative comparisons of anomaly plus the ERA5 mean, distinct from the probability vote. Logit terms are in effects.csv. all-lead1.csv.gz includes all 864 targets. groups.csv contains paired regional and diagnostic counts.
- **chirps3.csv.gz** contains 2,448 point-months over the 30-year base and four reviewed monsoons. Values are sampled from 0.05° CHIRPS v3 TIFFs. A separate nine-cell mean has its own thresholds. **cmorph-daily.csv.gz** contains 8,784 0.25° adjusted nearest-cell daily totals. monthly-sources.csv carries NOAA file hashes and hashes of the CHIRPS raster windows as read by rasterio. ERA5 and 2.5° GPCP categories use the earlier study’s point series. The alternative gridded checks do not alter any ERA5 outcome. Products can share data and are not fully independent.
- **frames.csv.gz** holds the 8,784 daily IMERG point samples and 1,072 peak-date EUMETSAT sample slots. Longitude and latitude are rendered on a 360 × 300 map over 60–78°E, 23–38°N. The central display pixel is checked separately from pixels whose centres are at most 20 km away. The visible test uses alpha above 90 on the 0–255 scale. H63 and IMERG nearby-only requires an unshaded central pixel. The 0.05° output spacing is a display setting. Frame links, time evidence and hashes are in frame-sources.csv.gz. There are 488 IMERG, 281 H63 and 281 IR108 accepted files. Both EUMETSAT layers lack exact samples at 05 and 11 PKT on 21 July and 17 PKT on 24 July 2023. Earlier years lack that matched sampling. One positive ERA5 peak date exists for each of 265 point-months overall. There are 134 eligible peak point-months in the EUMETSAT years, with 71 distinct dates.
- **passages.csv** contains the nearest approach of each eligible observed low and its earlier context. drivers-by-month.csv gives the full historical correlation grid. physical.csv, ocean.csv and bsiso-monthly.csv contain derived inputs. reference-files.csv, cpc-files.csv, the two satellite manifests and ../research/source-urls.tsv document sources. NOAA CPC / NCEI, NASA GIBS, EUMETSAT, CHIRPS, Copernicus ERA5 via Open-Meteo, NOAA PSL, BoM, Kieran Hunt, IBTrACS and BSISO links and coverage notes are in the HTML report.
- **balance.csv**, guidance.csv, dynamics.csv, screen.csv and fit.json preserve the analysis trail. The production forecast is in ../app/assets/rainfall.js and the input readers in seasondata.js. The review data is read separately in season.js. The app weights include a copy of fit.json. No weather observation after 2024 is used for the scores. The independent UI test loads a 2026 NMME forecast and SST feed and exercises a synthetic IndexedDB example, excluded from the ledger.

## Reproduce from the included derived data

Use a working copy. The commands write reports and re-create the seasonal assets. Use Python with pandas, numpy and Node. The source ZIP contains all required historical predictors, model checkpoints and reference series for this replay. Run from the project root.

```sh
mkdir -p out
python3 monsoon/dev.py
python3 monsoon/dynamics.py
python3 monsoon/balance.py
node research/replay27.cjs
node research/review27.cjs
node checks/monsoon.cjs --export
node checks/reconcile.cjs
python3 monsoon/diagnostics.py
python3 monsoon/cases.py
python3 monsoon/report.py
```

Fetching the original multi-gigabyte grids is optional. Commands below use an external folder for the raw archives. The live endpoints may change or remove older versions. Fill RAW using research/source-urls.tsv and monsoon/cpc-files.csv, with files under their listed names. Place the extra files in DATA using monsoon/reference-files.csv. Use Python requests, netCDF4, rasterio, eccodes, pyarrow and Pillow in addition to the analysis packages. The recorded UI test also requires the July 2026 NMME anomaly file from the CPC ENSMEAN folder, listed in qa-grid.sha256.

```sh
python3 monsoon/cpc.py "$RAW"
python3 monsoon/physical.py "$DATA" "$RAW"
python3 monsoon/diagnostics.py "$DATA"
python3 monsoon/noaa.py "$DATA/cmorph"
python3 monsoon/chirps.py "$DATA/chirps"
python3 monsoon/frames.py "$DATA/frames"
python3 monsoon/water.py "$DATA"
python3 monsoon/pixels.py "$DATA/frames"
python3 monsoon/cases.py
python3 monsoon/tracks.py "$RAW"
python3 monsoon/report.py
```

Check counts and hashes before comparing a fresh fetch. The original TIFF hashes are for the sampled windows. Some archives may return a nearby time or an empty image. Do not replace rejected slots with a different timestamp. The first-issued live score requires new observations and is separate from the retrospective study.

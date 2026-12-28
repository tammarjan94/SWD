# TMD 2.5 rainfall outlook

Pakistan · 25 December 2026 · Android release 7 · Experimental

## What the tests showed

TMD 2.5 placed **4,275 of 9,504** monthly rainfall forecasts in the correct category. TMD 2.4 had 4,016. June–September accuracy rose from **35.0% to 40.6%**. Monsoon rainfall in millimetres remains difficult. Its mean absolute error barely changed, from 41.37 to 41.38 mm. A 100% target remains out of reach on this record.

The comparison covers 18 ERA5 points in Pakistan, 48 target months in 2021–24 and 11 forecast leads per month. That gives **864 distinct location-months**. Nearby points share weather. Forecasts for the same target share a result. A sample of four monsoons is too short to promise a similar improvement next year. The release uses no 2025 or later local outcomes for fitting or scoring.

[Explore all 2,737 previous misses offline](../docs/current/Miss-Explorer.html)

### How to read the scores

The target is total monthly precipitation, including the water equivalent of snow. Each point and calendar month has fixed 1981–2010 cutoffs at the lower and upper thirds. Equal values enter the middle class. The highest probability wins, with the first maximum used on ties in both releases. The percentages measure the correct **below, near or above normal** category. They do not measure rain on any given day, exact totals or storm timing.

A miss in these tables is an observed above-normal category that did not rank first. A false alarm is a first-ranked above-normal category that did not occur. MAE means average absolute error of the estimated total. Brier skill measures the gain in the full three-probability score relative to fixed historical frequencies. A negative value is worse. All rows count, including those labelled “No clear tilt” in the app.

| Group | Rows | 2.4 | 2.5 | Misses | False alarms | MAE in mm | 2.5 Brier skill |
| --- | --- | --- | --- | --- | --- | --- | --- |
| All months | 9,504 | 42.3% | 45.0% | 2,737 → 2,310 | 858 → 1,271 | 27.05 → 26.71 | 0.0271 |
| Jun–Sep | 3,168 | 35.0% | 40.6% | 1,197 → 900 | 164 → 448 | 41.37 → 41.38 | 0.0199 |
| Dec–Mar | 3,168 | 50.3% | 50.6% | 578 → 567 | 263 → 261 | 23.95 → 22.71 | 0.0385 |
| Apr–May | 1,584 | 40.3% | 42.5% | 391 → 324 | 248 → 343 | 21.14 → 21.32 | 0.0081 |
| Oct–Nov | 1,584 | 42.6% | 44.9% | 571 → 519 | 183 → 219 | 10.48 → 10.79 | 0.0387 |
| Three months | 7,452 | 37.6% | 42.1% | 1,968 → 1,331 | 808 → 1,498 | 55.80 → 54.20 | 0.0334 |
| Three months starting Jun–Sep | 2,592 | 35.6% | 41.9% | 912 → 521 | 130 → 524 | 76.30 → 74.77 | 0.0479 |

Monthly Brier skill increased from 0.0062 to 0.0271. The June–September value increased from 0.0011 to 0.0199. The resulting probabilities are still close to a climate reference in many cases. Three-month totals cover complete windows only, with start leads 1–9. The June–September start group can include October or November.

## Reconciliation of all 2,737 misses

The old release missed 2,737 of 3,179 above-normal lead forecasts. They came from **285 different location-months**. At 190 of them, all 11 leads missed. Of the old misses, 1,043 had tied maximum reference probabilities, 438 had unequal maxima in the unadjusted reference, and 1,256 had an active adjustment. The ties arose from the same climatological frequencies being used at several leads. There was no forecast reason to prefer the first entry in those ties.

The new ensemble recovered **537** prior misses, lost **110** former above-normal hits and left **2,310** misses. Across all three classes, 1,160 previously incorrect answers became correct, while 901 former hits became incorrect. Direct reversals between dry and wet fell from 1,821 to 1,562.

The upper category was called 2,140 times, up from 1,300. The false-alarm count rose from 858 to 1,271. The share of calls that proved false dropped from 66.0% to 59.4%. Detection of above-normal cases improved from 13.9% to 27.3%. A wetter call still fails more often than it succeeds in this sample.

### What actually happened in the missed months

- **Frequency.** In 236 of the 285 location-months, ERA5 showed more days of at least 1 mm than usual for the month. In 20 of the 285, no day reached 1 mm. In dry regions the historical upper threshold can be very low.
- **Concentration.** One day supplied at least half of the monthly total in 109 cases. A day of at least 50 mm occurred in 28. The ledger records each peak date, three wettest days’ share, longest dry and wet runs, and wet spells lasting two or more days. A small number of events can change a category late in the month.
- **Threshold sensitivity.** Twenty-five outcomes were less than 1 mm above the upper cutoff. Only 245 of the 285 also exceeded the arithmetic mean. Skewed rainfall distributions separate these definitions of normal.
- **Track association.** Of the 285, 233 had at least one nearby WD, 59 had a low, and 29 a tropical track. Only one had same-day WD and low proximity. Counts overlap. Assigning each day to one group, the largest share of monthly rain fell outside the selected track radii in 200 cases, on WD days in 58, on tropical-track days in 14 and on low days in 13. A catalogue gap, track outside a radius or untracked convection is possible. Absence of a matching track does not prove there was no system.
- **Satellite cross-check.** GPCP also classified 243 of the 285 location-months above normal. CHIRPS agreed on 13 of 17 at Shadi Palli. For monsoon cases these figures were 105 of 117 and 8 of 9 respectively. The sample uses each product's own historical thresholds. Grid agreement cannot certify village rainfall.

## Monsoon in detail

The 1,197 misses in June–September came from 117 location-months. At 96 of them, every lead failed. There were 637 tied maxima and 252 other inactive forecasts. Another 308 misses came from active forecasts. The old model never ranked above-normal rain first for Sindh or KP in this monsoon sample.

TMD 2.5 recovered 338 former misses and lost 41 former hits. Detection rose from 90 of 1,287 to 387 of 1,287, or **7.0% to 30.1%**. False alarms rose from 164 to 448. The false share among wetter calls fell from 64.6% to 53.7%. Dry-to-wet and wet-to-dry reversals declined from 808 to 561.

### By target month

| Month | Rows | 2.4 | 2.5 | Misses | False alarms | MAE in mm |
| --- | --- | --- | --- | --- | --- | --- |
| 6 | 792 | 37.6% | 36.7% | 287 → 221 | 60 → 145 | 16.85 → 17.01 |
| 7 | 792 | 17.8% | 31.8% | 380 → 322 | 13 → 79 | 50.95 → 51.62 |
| 8 | 792 | 45.3% | 47.5% | 299 → 198 | 38 → 125 | 81.97 → 81.40 |
| 9 | 792 | 39.1% | 46.5% | 231 → 159 | 53 → 99 | 15.71 → 15.48 |

July improved most. June lost seven correct classifications, even as its above-normal misses fell. An observed above-normal July was less common in the 2011–19 fitting sample than in the reviewed four years. The new model still struggled with that shift.

### By lead in months

| Band | Rows | 2.4 | 2.5 | Misses | False alarms | MAE in mm |
| --- | --- | --- | --- | --- | --- | --- |
| 1-2 | 576 | 35.1% | 41.0% | 222 → 154 | 24 → 91 | 41.24 → 41.36 |
| 3-5 | 864 | 36.1% | 42.0% | 351 → 212 | 0 → 168 | 41.47 → 41.56 |
| 6-11 | 1728 | 34.4% | 39.8% | 624 → 534 | 140 → 189 | 41.36 → 41.29 |

### By year

| Year | Rows | 2.4 | 2.5 | Misses | False alarms | MAE in mm |
| --- | --- | --- | --- | --- | --- | --- |
| 2021 | 792 | 51.3% | 45.5% | 141 → 105 | 45 → 157 | 35.90 → 35.59 |
| 2022 | 792 | 19.4% | 32.6% | 466 → 371 | 39 → 88 | 60.97 → 61.74 |
| 2023 | 792 | 37.8% | 39.1% | 289 → 237 | 37 → 74 | 31.42 → 31.00 |
| 2024 | 792 | 31.4% | 45.3% | 301 → 187 | 43 → 129 | 37.20 → 37.18 |

The model lost ground in 2021. Omitting any single year from the paired monsoon comparison leaves a gain of 2.9 to 9.5 percentage points. This sensitivity analysis keeps the forecasts fixed. It is not an independent re-training test.

### By region during the monsoon

| Group | Rows | 2.4 | 2.5 | Misses | False alarms | MAE in mm | 2.5 Brier skill |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Sindh | 704 | 29.7% | 44.2% | 363 → 160 | 0 → 197 | 50.42 → 50.79 | 0.0337 |
| Punjab | 704 | 37.1% | 38.5% | 165 → 184 | 98 → 73 | 48.81 → 48.54 | 0.0053 |
| KP | 880 | 36.2% | 36.7% | 264 → 259 | 0 → 14 | 46.07 → 45.92 | -0.0043 |
| Balochistan | 880 | 36.2% | 43.4% | 405 → 297 | 66 → 164 | 23.48 → 23.58 | 0.0452 |
| Shadi Palli | 176 | 25.0% | 37.5% | 99 → 68 | 0 → 28 | 53.47 → 53.81 | 0.0290 |

These are groups of four or five points in each province. They do not represent area averages. KP monsoon probabilities still scored below fixed climatology, and Punjab recorded more upper-class misses. In Sindh, above-normal detection improved and the false-alarm count also rose.

### All months by region

| Group | Rows | 2.4 | 2.5 | Misses | False alarms | MAE in mm | 2.5 Brier skill |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Sindh | 2,112 | 46.1% | 52.4% | 778 → 534 | 111 → 357 | 19.49 → 19.75 | 0.0299 |
| Punjab | 2,112 | 37.2% | 38.5% | 456 → 426 | 360 → 376 | 28.61 → 28.28 | 0.0038 |
| KP | 2,640 | 42.5% | 42.4% | 557 → 547 | 190 → 236 | 42.08 → 41.11 | 0.0169 |
| Balochistan | 2,640 | 43.0% | 46.8% | 946 → 803 | 197 → 302 | 16.80 → 16.64 | 0.0546 |
| Shadi Palli | 528 | 50.2% | 55.9% | 171 → 136 | 24 → 60 | 20.46 → 20.94 | 0.0261 |

### Shadi Palli

Across the sixteen monsoon months at Shadi Palli, the score improved from 44 to 66 correct out of 176. **All 44 leads across the four 2023 monsoon months missed the top category.** In June, July and September the grid fell in the upper third. In August it fell in the lower third. The distribution remained bunched around normal. In 35 out of those 44 cases the top two probabilities were less than five percentage points apart. A lack of a strong signal still counts as an error when its top category is wrong.

In August 2022 a large fraction of the total came on a few days, with 19 wet days overall. Five of the eleven leads recovered the correct upper category. In August 2024 all eleven recovered it. In September 2024 the ERA5 estimate was 16.6 mm against a threshold of 14.9 mm. GPCP was above, while CHIRPS was near normal. These are gridded estimates. No exact local gauge total is inferred. The review does not change the reports in the separate short-range test history.

## What changed in the forecast

1. **The seasonal model separates four calendars.** December–March uses the winter regime, April–May pre-monsoon, June–September monsoon and October–November post-monsoon. Each has independent weights for leads 1–2, 3–5 and 6–11. Tropical activity and WD–low overlap are separate conditional diagnostics. The sample is too sparse to justify a stand-alone classifier for those rare overlaps.
2. **History adapts to the point.** The baseline retains fixed 1981–2010 thresholds. The model combines recent same-month frequencies, ten-year exponential decay, a rolling 30-year sample and deviations since 2011 shrunk with 12 same-month or 31 seasonal prior observations. In the monsoon and winter, 25% of the final local estimate comes from a distance-weighted regional correction over the last available decade. Neighbour weights decay over 340 km. The same mechanism applies to all points, with no overrides for a date or station.
3. **Statistical learning runs on the phone.** A small CatBoost ensemble and regularised multinomial logistic regression supply a combined probability estimate. Their share is learned separately for each season and lead band and can approach zero. Predictors include location, target month, lead, historical frequencies, Niño state and change, AO and delayed ocean and North Atlantic indices. Index-only analogues are separate candidates. The model includes no realised target-month rainfall, storm trajectory, MJO phase or future satellite image. The 30-day MJO model is separate.
4. **Training respects the issue.** Classifier training for 2011–13, 2014–16, 2017–19, 2020 and 2021–24 ends in 2009, 2012, 2015, 2018 and 2019 respectively. New operational classifiers use outcomes through December 2024. The two-month buffer applies to recent local and regional outcomes, with December 2024 as the final possible month. Niño and AO use the previous month. DMI and NAO use eight-month lags because the available files are delayed. Elapsed-month changes use still earlier data. Real-time publication dates and historic revisions are imperfectly known. Incomplete required inputs restore historical rates.
5. **Calibration uses older years.** Nonnegative weights minimise the three-category Brier loss on 2011–19 with a penalty that shrinks each lead group toward the season and each season toward the shared model. Constraints keep a reference contribution and limit the share of individual analogues. The regional blend and external adjustment were compared on older records. The previous errors and the comparison years were already known during development. Treat every 2021–24 result as retrospective. The analysis does not establish prospective performance.
6. **NOAA guidance has limited influence.** When available, NMME monthly rain anomalies can tilt the probabilities at leads 1–5 for June–September. The log adjustment is half the anomaly divided by the sum of 20 mm and the historical mean, with the ratio limited to ±1. The lower category moves in the opposite direction. Missing grids leave the local distribution intact. The change from local-only to assisted monsoon accuracy was 39.7% to 40.6%. Upper-category hits rose from 305 to 387 and false alarms rose from 352 to 448. The app can fetch the current issue's precipitation grid after day 7 in relevant months and caches it locally. An early-month forecast can differ from the archived assisted run.
7. **The amount and three-month outlook use historical sequences.** Monthly probabilities redistribute weight among 30 historical totals within each class. The headline amount is their weighted mean. Three-month totals reweight full sequences using the product of monthly probability ratios, with a floor of 0.01 on each ratio. A season crossing New Year uses 29 complete reference sequences. The median and 20th–80th percentile range appear separately. The monthly range included 59.2% of all outcomes and 49.9% of monsoon outcomes. The monsoon range is too narrow to treat as a calibrated 60% interval. The monthly median had MAE 25.31 mm overall and 40.50 mm during monsoon but underestimated monsoon amounts by 16.07 mm on average. TMD keeps the weighted mean as the primary amount.
8. **Uncertainty stays visible.** The app displays “No clear tilt” when the top two rain probabilities differ by less than five percentage points. This applied to 4,321 monthly forecasts and 1,742 during the monsoon. There were 835 monsoon forecasts with above normal ranked first. Of those, 387 were correct. Requiring a ten-point gap would have kept only 214 calls, with 126 correct and 88 false. This is a diagnostic subset. The reported accuracy never drops the difficult rows.

## Model comparisons

### Development and review blocks

| Block | Season | Rows | Top class | Above detected | False alarms | MAE in mm |
| --- | --- | --- | --- | --- | --- | --- |
| 2011–19 | All | 19998 | 44.2% | 26.7% | 2389 | 22.04 |
| 2011–19 | Monsoon | 6732 | 44.0% | 32.2% | 985 | 31.19 |
| 2020 | All | 2376 | 37.7% | 22.8% | 285 | 23.96 |
| 2020 | Monsoon | 792 | 39.6% | 32.9% | 104 | 32.12 |
| 2021–24 | All | 9504 | 45.0% | 27.3% | 1271 | 26.71 |
| 2021–24 | Monsoon | 3168 | 40.6% | 30.1% | 448 | 41.38 |

The first block fits the combination. The 2020 bridge year performed poorly. Historical validation of the earlier TMD version already included that year. No 2025+ independent forecast score is claimed. All 11 lead times are treated equally in the main score. The 2021–24 comparison includes four complete years at each point and eleven issues for each monthly target.

### Monsoon challengers in 2011–19

| Model | Model share | Top class | Brier loss | Above detected | False alarms |
| --- | --- | --- | --- | --- | --- |
| Regularised logistic | 50.0% | 41.6% | 0.6229 | 27.8% | 1458 |
| Random forest | 50.0% | 41.5% | 0.6231 | 26.9% | 1196 |
| XGBoost | 50.0% | 39.8% | 0.6233 | 28.8% | 1448 |
| CatBoost | 50.0% | 40.8% | 0.6224 | 27.0% | 1266 |
| Four classifiers | 50.0% | 40.1% | 0.6227 | 28.5% | 1422 |
| 1981–2010 frequencies | 100.0% | 41.9% | 0.6236 | 0.0% | 0 |
| 10-year decay | 25.0% | 41.3% | 0.6207 | 27.3% | 1058 |
| Last 30 eligible years | 50.0% | 44.0% | 0.6208 | 23.7% | 653 |

The unallocated share is fixed climatology. These are comparisons of individual candidates at common or specified strengths. Log loss was not the optimisation target. The model was chosen for probability quality across seasons. The best single categorical hit rate in one trial cannot establish a durable advantage.

### External comparisons

For 6,912 paired 2021–24 rows at leads 1–8, TMD mean-amount MAE was 26.70 mm, CFSv2 27.08 mm, NMME 28.10 mm and the fixed mean 27.21 mm. Translating **each mean amount** into a historical class gave 2,401 hits for TMD, 2,571 for CFSv2, 2,527 for NMME and 2,432 for the fixed mean. This scoring rule differs from ranking the three probabilities. TMD did not win every metric and includes NMME for a subset. The archive uses the CPC anomaly added to a common local mean with negative amounts bounded at zero. Model normals and issue dates differ.

The comparison of older guidance uses CPC GRIB fields for 2011–19. The archived files have incomplete coverage. Current-month records are excluded. Across overlapping point samples, GRIB versus netCDF anomaly correlations were about 0.84 for CFSv2 and 0.93 for NMME. Archive formats cannot be assumed identical. The analysis retains both source hashes and point-level differences. No missing file or field was interpreted as a dry forecast.

### Rain patterns and system activity

| Event | Unique positive months | Mean probability | Brier skill |
| --- | --- | --- | --- |
| At least one wet day | 236 | 77.9% | 0.0489 |
| Two or more consecutive wet days | 198 | 65.6% | 0.0231 |
| At least one 25 mm day | 78 | 24.1% | 0.0048 |
| At least one 50 mm day | 24 | 7.9% | 0.0042 |
| Nearby WD | 201 | 68.8% | -0.0011 |
| Nearby low | 70 | 16.8% | 0.0057 |
| Same-day WD and low | 2 | 2.2% | -0.0057 |
| Nearby tropical track | 25 | 3.4% | 0.0058 |
| Under half-normal rain | 124 | 40.8% | 0.0182 |

These checks use the same conditional historical months as the local forecast. Their Brier reference is the 1981–2010 binary rate. The two WD–low months carry only two distinct outcomes despite 22 lead rows. No reliable interaction or tropical-track timing forecast can be inferred. A wet day is ≥1 mm. Nearby means within 650 km for a WD and 400 km for lows or tropical tracks. Positions use the retained catalogue domains. Daily rain contexts use tropical proximity first, then overlap, low alone, WD alone and finally no recorded nearby track. A tropical track can include periods below named-storm strength. Neither wind severity nor flooding follows from a rain category alone. Use PMD for official warnings.

## Evidence and limits

- The original 18 ERA5 point series span 1981–2024 and contain 289,278 daily grid records from [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api), with attribution to Copernicus / ECMWF and Open-Meteo under CC BY 4.0. Daily boundaries use Asia/Karachi. Nawabshah and Bahawalpur are absent in the original sample. No missing point has been substituted. The global map still provides a coarse reference outside trained areas.
- Satellite comparisons use [GPCP](https://psl.noaa.gov/data/gridded/data.gpcp.html) and the Shadi Palli [CHIRPS](https://www.chc.ucsb.edu/data/chirps) v2 grid. Both include non-satellite inputs. GPCP covers a much wider area. The previously collected half-hour CMORPH, IMERG, IR108 and H63 samples cover selected days. Only five of the missed Shadi Palli months have any of these frame samples. Their centre and nearby signals are kept separate. The review reused the archived records. It did not obtain continuous new satellite imagery for every missed month.
- WD and low catalogues come from [Hunt WD tracks](https://doi.org/10.5281/zenodo.22101482) and [Hunt monsoon LPS tracks](https://doi.org/10.5281/zenodo.22142640). Tropical proximity uses NOAA NCEI IBTrACS v4r01 main tracks. The WD catalogue filters for regional impacts and may miss southern tracks. NOAA PSL supplies climate indices and [NOAA CPC](https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/) supplies archived forecasts. BoM RMM phases on peak dates are verification context only.
- Background readings include [Pakistan’s two-stage monsoon](https://digitalcommons.usu.edu/psc_facpub/6/), [the SEAS5 and NMME comparison](https://doi.org/10.1002/joc.6535) and [sensitivity to the 2022 extremes](https://doi.org/10.1038/s41467-023-42377-1). The performance numbers above come only from the packaged calculations. The report makes no claim of endorsement or superiority to a national service.
- The source archive contains the retained 2.4 report and inputs, raw-source URLs and hashes, classifiers for each time split, development scores, all 9,504 paired rows, the 2,737 miss rows, 285 month records, all regressions, false alarms, interval checks, activity tests and reproduction instructions. These private research files contain no signing credentials.

## Android checks

The signed TMD 2.5 APK uses the 2.4 package, permissions and single release signer. Android alignment and signature checks passed. The loader and the TJ Rain 5.6 engine are byte-identical. All 18 extracted sections, 85 replays and 680 three-hour windows matched. The old and new rainfall engines reproduced 16,956 paired monthly and three-month forecasts. The separate Python model matched all 9,504 monthly JavaScript probability vectors within the five-decimal rounding tolerance.

An Android 9 emulator accepted 2.4 and then the signed 2.5 update without uninstalling. Its Linux app UID and first installation time stayed unchanged. Its WebView 66 could not parse the modern JavaScript used by both releases, so that device could not render the screens. The signed app assets passed current Chromium tests with a simulated Android bridge, saved model samples, multiple screen widths, point changes, global fallback, maps, charts, report generation and local questions. The test did not verify migration of a populated user's database, native GPS, actual document picker completion, notifications or live forecast delivery on a physical handset. Keep Android System WebView current.

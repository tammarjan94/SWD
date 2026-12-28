# Seasonal research | TMD 2.4

25 December 2026 · Pakistan · experimental outlook

## What the tests showed

Monthly temperature carried more predictive information than rainfall. The monthly rain model reduced the multiclass Brier score by about 0.62% relative to fixed climatology. That is a small difference on four test years. The evidence does not establish superiority to global models. The app shows a climate reference in cases where the validation test fails or current drivers are incomplete.

### Retrospective forecasts for 2021–24

| Variable | Cases | Highest class correct | Brier skill | Mean absolute error | Baseline error |
| --- | ---: | ---: | ---: | ---: | ---: |
| Monthly precipitation | 9,504 | 42.3% | 0.0062 | 27.05 mm | 27.21 mm |
| Monthly temperature | 9,504 | 57.4% | 0.1321 | 1.20°C | 1.35°C |
| Three-month precipitation | 7,452 | 37.6% | 0.0092 | 55.80 mm | 56.49 mm |
| Three-month temperature | 7,452 | 55.6% | 0.1950 | 0.93°C | 1.09°C |

The 9,504 monthly rows count 18 points × 48 target months × 11 issue leads. There are 864 point-month outcomes and four years, with substantial spatial dependence. Multiple leads share the same result. Adjacent three-month seasons also overlap. Do not interpret these counts as independent trials. The highest monthly precipitation class was predicted 1,300 times. Of those, 858 were false alarms. It missed 2,737 of 3,179 upper-category events. Extreme-rain decisions need short-range guidance and local observations.

| Research group | Monthly rows | Rain hit rate | Rain Brier skill | Temperature Brier skill |
| --- | ---: | ---: | ---: | ---: |
| Sindh | 2,112 | 46.1% | 0.0062 | 0.0552 |
| Punjab | 2,112 | 37.2% | 0.0009 | 0.1113 |
| KP | 2,640 | 42.5% | 0.0037 | 0.2132 |
| Balochistan | 2,640 | 43.0% | 0.0131 | 0.1294 |
| Shadi Palli | 528 | 50.2% | 0.0034 | −0.0018 |
| Winter | 3,168 | 50.3% | 0.0093 | 0.1230 |
| Monsoon | 3,168 | 35.0% | 0.0011 | 0.1844 |
| Transition | 3,168 | 41.4% | 0.0085 | 0.0888 |

Regional rows are pooled point samples, not averages over a whole province. The negative local temperature score at Shadi Palli shows that a positive national result need not transfer to a specific point.

### Archived global model comparison

The paired evaluation uses 6,912 common point, target and lead rows at leads 1–8 months. Four years do not provide strong evidence of a durable ranking.

| Estimate | Precipitation MAE | Amount in correct class | Opposite class |
| --- | ---: | ---: | ---: |
| CFSv2 | 27.076 mm | 2,571 | 671 |
| NMME | 28.099 mm | 2,527 | 942 |
| TMD | 27.016 mm | 2,411 | 673 |
| Fixed mean | 27.211 mm | 2,432 | — |

Here a hit means the estimated **amount** was in the correct class. In the main table a hit uses the highest **probability**. CFSv2 and NMME amounts are reconstructed by adding each system’s archived monthly ensemble mean anomaly to a common ERA5 mean and bounding rainfall below at zero. Initialisation days and model normals differ. The CPC products are related. The comparison is indicative. No ECMWF or UKMO hindcast score is claimed.

For the 671 dry-to-wet or wet-to-dry CFSv2 reversals, TMD gave the correct amount class 74 times. Conversely CFSv2 was correct in 79 of TMD’s reversals. For Quetta in April 2024 at three months lead, the verification grid estimated 125.5 mm, against a 22.2 mm normal. CFSv2 implied about 9.1 mm and TMD 24.4 mm. Both underestimated the event. See reversals.csv.gz for all reversals, including the satellite-blend departure. No single-event corrections were made.

## Observations and system tracking

- Eighteen ERA5 point series from Open-Meteo cover 1 January 1981 through 31 December 2024, or 289,278 daily point records. These are reanalysis estimates, with precipitation including snow water equivalent. The service returned a rate limit for Nawabshah and Bahawalpur. IDs 3 and 9 in regions.csv have no trained model. Other IDs retain their original numbers. The main tab still supports global locations.
- A separate 16,071-day CHIRPS v2 series covers Shadi Palli. NOAA GPCP provides a satellite and gauge blend for a broader 2.5° cell at each site. Across 216 calendar-month and point comparisons, the median 44-year ERA5/GPCP rank correlation was 0.743. The equivalent median for ERA5 versus CHIRPS at Shadi Palli was 0.434. The ERA5 and GPCP anomalies had the same sign in 683 of 864 point-months in 2021–24. Products differ in footprint, local-day alignment and inputs. These are cross-checks, not independent gauges.
- The prior TJ Rain development archive supplied sampled CMORPH, IMERG, IR108 and H63 records. This review recomputed activity from the saved frames. It did not retrieve new raw imagery for every historical date. On 85 selected days there were 4,080 complete paired half-hours in PKT. At 0.1 mm/h, 277 showed central activity in both products, 3,422 in neither, 80 only in CMORPH and 301 only in IMERG. The stored CMORPH depth was compared with 0.05 mm per half-hour. The IMERG class is a rate. A further 276 CMORPH and 576 IMERG half-hours showed a nearby signal without a central signal. IR108 had 2,815 samples and H63 had 2,678. Missing coverage stayed missing. The selected cases favour active weather. The date 27 August 2024 had 1 CMORPH and 4 IMERG active central slots, versus 13 and 21 nearby-only slots. This cannot certify actual rain at a house.
- The Hunt WD catalogue gave 3,674 distinct tracks crossing 60–77°E, 23–38°N. The catalogue itself filters for Himalayan and northern India impacts, so some southern systems may be absent. A track can cross both sides of 30°N. Strength bins use development-period thirds of whole-track maximum upper vorticity (8.5204 and 12.8772 in catalogue units). Strength is retrospective. The app does not use a future track maximum as an input.
- The monsoon catalogue gave 783 tracks with observed positions in 58–100°E, 17–35°N. Bay and Arabian sectors are approximate boxes. Western low activity uses tracks west of 77°E. Nearby WD and monsoon activity use 650 and 400 km sample radii respectively. IBTrACS North Indian Ocean main tracks provide tropical proximity context within 400 km. These are associations. For Shadi Palli the July wet-day fraction was 59.0% on 105 days near a catalogued low versus 12.1% on other days. In August it was 65.2% on 138 such days versus 11.7%. The corresponding January WD contrast was only 2.4% versus 1.5%. This does not establish causation or a forecast of future tracks.

## Signal checks

The screening file contains 49,248 combinations of site, month, driver and lag, including missing series. These are exploratory Spearman rank relationships. At a two-month lag, 1,213 comparisons with at least 36 available years and absolute early correlation ≥0.30 passed a simple magnitude screen. Of those, 633 reversed sign in 2011–24. In 166 the full-period ERA5 sign disagreed with GPCP. A historical association was therefore not promoted to a universal favourable rule. This exploration includes the historical evaluation years. It cannot be called independent prospective research.

The phase tables cover every calendar month, weak RMM and phases 1–8, with same-day and four subsequent seven-day windows. They use wet-day share at ≥1 mm, plus nearby systems. The amplitude, phase progression, Niño state and filtered convection subgroups are in groups.csv.gz. For Shadi Palli the wet-day share over days 1–7 after phase 3 was 1.0% against 1.7% in January, 21.5% against 17.5% in July and 31.0% against 16.1% in August. The August phase sample had 58 dates in 16 years. Its early and later shares were 14.3% and 58.4%. Many dates overlap. The phase cannot be treated as a reliable all-season yes/no rule.

The separate 30-day model uses the RMM observation dated three days before issue. For each site, origin month and phase, the empirical event frequency is shrunk toward the 1981–2010 rate with 90 prior days. An adjustment requires improved Brier score in 2011–20 and wins in at least six separate years. Windows crossing split boundaries are excluded. Only 38 of 216 site-month cells passed for the event of at least 10 mm over days 1–30. The 2021–24 Brier skill was 0.00488. Weekly ≥1 mm Brier skills were 0.00842, 0.00829, 0.00585 and −0.00115. Week four was weaker than baseline. Observed MJO phases are never projected months ahead.

## Model and limitations

1. December–March and June–September use separate driver combinations. Other months use a transition combination. Every calculation matches the same calendar start month and lead. Winter uses Niño 3.4, its three-month change, AO and their Niño–AO interaction. Summer uses Niño, its change, delayed IOD and their Niño–IOD interaction. Transition uses Niño, change, AO and delayed IOD. Monthly indices use the previous month, with an eight-month lag for the slower HadISST DMI archive. The DMI input is stale by design. It is not a prediction of the target month's IOD. If a required value is missing, use the reference. Revisions and exact historical publication times were unavailable, so hindcasts assume those lagged observations had been published.
2. The regression uses standardised distances clipped to ±2.5 deviations per axis. Gaussian neighbour weights shrink with distance, lead and sparse matches. Similarity is exp(−distance). It is not a probability. A ten-year exponential recency term gives more weight to recent observations for temperature. The rest is fixed climatology. Observations enter expanding historical training rows only if the complete target ended by two months before issue. Training responses stop in December 2024. The model uses no 2025+ local outcomes. Later climate indices are inputs only.
3. Class boundaries are the lower and upper thirds of the 1981–2010 distribution. Ties go to the middle class. Dry regions can have no lower class when the lower cutoff is zero. Percentages describe model frequencies, not certainty. The three-month baseline omits the final start year where a season would cross into 2011.
4. Validation is grouped by region, seasonal regime, lead band (1–2, 3–5 or 6–11), variable and duration. A minimum of 60 validation cases, lower total Brier loss and improvement in a majority of validation years are required. The gate enabled 104 of 144 groups. Brier score sums squared probability errors over three classes. Skill equals one minus score divided by baseline score. The tie breaker for a hit is the first maximum. The gate did not improve every test. The unfiltered rain candidate scored 0.0101, above the released 0.0062. No test-driven gate replacement was made. There is no blind 2025+ score.
5. Weather factors in the report are historical directional associations or independent model departures. They are not causal attributions. The OLR study uses a two-sided 20–60 day filter with a ten-day equatorial lead, for retrospective diagnostics only. It is not the official BSISO. The equatorial wind index, jet winds, regional pressure, height contrasts and surface fields are proxies. The study did not validate a full blocking classifier, Rossby wave tracker, official BSISO forecast, exact onset, province-wide areal totals or named-storm predictions.
6. A wet week is an operational proxy with ≥10 mm and at least two ≥1 mm days in June–September. Onset and withdrawal panels show historical week-end ranges. Three consecutive daily maxima above a local monthly 90th percentile or minima below a 10th percentile define heat/cold proxies. Drought uses half-normal rainfall, intense rain a 50 mm day and wind a 40 km/h daily maximum. The risk layer reuses precipitation weights where allowed. No independent hazard calibration or dust, flood or official heatwave detection is claimed. Consult PMD for warnings.

## Data provenance and replication

The source archive contains the reduced inputs and the scores. Data retrieval manifest source-urls.tsv records the public endpoints and hashes. Original scientific archives are not redistributed. Check site terms before redistributing any data product. The seasonal app is for private research use.

- Historical reanalysis and seasonal forecasts via [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api), CC BY 4.0. ERA5 from Copernicus / ECMWF. Weekly and monthly ECMWF estimates via the [seasonal API](https://open-meteo.com/en/docs/seasonal-forecast-api). Transformations include point selection, aggregation, anomaly comparison and statistical modelling. The data providers do not endorse this application.
- NOAA PSL [GPCP monthly](https://psl.noaa.gov/data/gridded/data.gpcp.html), NCEP/NCAR monthly reanalysis, interpolated OLR, ERSST v5, NOAA indices, NCEI IBTrACS v4r01 and upper 700 m North Indian Ocean heat content. The app’s Niño series uses the index supplied by PSL, which currently identifies ERSST v6. The SST map uses ERSST v5 and shows the twelve archived months ending November 2026. The app can refresh Niño, DMI, AO, NAO, RMM and available model guidance. Other research fields are dated snapshots.
- [Australian Bureau of Meteorology RMM](https://www.bom.gov.au/climate/mjo/). The operational index processing changed in 2014. The archive is treated as a historical diagnostic with that caveat.
- Kieran Hunt, [WD tracks](https://doi.org/10.5281/zenodo.22101482) and [monsoon LPS v5.5.1](https://doi.org/10.5281/zenodo.22142640), ERA5-derived. Positions selected, counted and grouped here. Follow original data and Copernicus licensing. The tracking catalogues are retrospective.
- [NOAA CPC NMME](https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/). December 2026 data embedded for the research points. CPC precipitation rates in mm/s were converted using the length of each target month. Temperature anomalies in K have the same numerical differences as °C. Entirely zero-filled end fields are skipped. No external data are sent to an AI service.
- TJ Rain 5.6 supplied local verification data. Satellite sources include the [Climate Hazards Center](https://www.chc.ucsb.edu/data/chirps), [NOAA CMORPH](https://www.ncei.noaa.gov/data/cmorph-high-resolution-global-precipitation-estimates/access/30min/8km/), [NASA IMERG](https://gpm.nasa.gov/data/imerg), EUMETSAT and H SAF. Natural Earth supplies the geographic linework.
- Method background includes [Hunt et al. on western disturbances](https://doi.org/10.5194/wcd-6-43-2025), [Barlow et al. on winter intraseasonal rainfall](https://doi.org/10.1175/MWR3026.1) and [Wang et al. on Pakistan’s two-stage summer season](https://digitalcommons.usu.edu/psc_facpub/6/). Their results motivated separate season and lead checks. No fixed favourable phase was imported from an individual year.

### Rerun

Use a fresh copy of the source folder. Install Python with numpy, pandas, scipy, netCDF4 and pyarrow. The bundled point tables, track summaries, RMM and driver series suffice for the following offline calculations. Node 20 or later runs the exact app model.

```sh
python3 research/points.py
python3 research/weekly.py
node research/evaluate.cjs
python3 research/audit.py
node checks/outlook.cjs
node checks/archive.cjs
```

The optional sources.py, extra.py, nmme.py and atlas.py scripts extract upstream files from raw/ relative to the working directory. Use the exact input versions and hashes, since upstream files can change. satellite.py expects the original 5.6 source under tj/work56/docs. Run sources.py before extra.py. The packaged source includes the resulting summaries. Compressed CSVs are gzip streams. The month index is zero-based from January 1981 in the JSON files. Point IDs are zero-based row numbers in regions.csv. The historical log uses 0 for below, 1 for near and 2 for above. The date range of the three-month score is constrained to seasons fully within the evaluation block.

### Installation and tests

The signed 2.4 APK has the same Android identity, single signer and permissions as 2.3. The rain engine and weather loader are byte-identical. The 18 extracted engine sections match TJ Rain 5.6. Eighty-five original replays with 680 windows had no output differences.

A clean Android 9 emulator accepted 2.3 and then 2.4 with adb install -r. Package UID and first installation time stayed the same. The emulator's 2018 WebView 66 lacks the JavaScript features required by the app, including optional chaining. It did not render the interface. Use a current Android System WebView. No existing user data was seeded, so saved-location migration was not verified. Current headless Chromium passed the signed asset tests using simulated native calls and an archived ECMWF response. Android document-picker completion, generated PDF bytes, live services on a phone, native GPS and actual on-device export were not verified. See docs/current for detailed results.

The analyst runs a small TF-IDF classifier over eight supported question types. Responses are computed templates grounded in selected values. The eighteen routing checks are development examples and were used during refinement. They measure neither open-ended reasoning nor forecast accuracy.

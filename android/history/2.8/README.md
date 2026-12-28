# TMD 2.8 Lab

TMD 2.8 runs a new next-month rainfall calculation beside the existing seasonal forecast. It retains the 2.7 forecast in the main outlook, map and exports. No method here establishes 90% skill.

**Start with TMD-2.8-Monsoon.html.** This file opens offline in a current browser. The experimental APK installs separately. Both Android 13 emulator configurations had WebView launch crashes. The original APK also failed on the first emulator. Browser tests passed using the signed application assets. See results/device.txt.

## Results

The primary score gives one point for each correct below-normal, near-normal or above-normal category for June through September. Each forecast uses the preceding calendar month as its issue. Actual lead time can be shorter than 30 days. All 18 points count for every target, including near ties, zero totals and satellite disagreements.

| Study | TMD 2.7 | 2.8 trial | Hits needed for 90% |
| --- | ---: | ---: | ---: |
| Development, 2021–24 | 129/288 · 44.8% | 148/288 · 51.4% | 260 |
| Held out, 2025–26 | 76/144 · 52.8% | 69/144 · 47.9% | 130 |
| 2025 alone | 33/72 | 29/72 | 65 |
| 2026 alone | 43/72 | 40/72 | 65 |

The trial had to improve both exact category hits and the multiclass Brier score on the newer years. It lost seven hits. The main model stays active. The trial is logged only for comparison. Its lower error in millimetres came from 2026. In 2025 that error rose from 32.71 to 33.20 mm. The two-year average fell from 29.70 to 26.53 mm.

| 2025–26 metric | Main | Trial |
| --- | ---: | ---: |
| Below normal correct | 32/45 | 37/45 |
| Near normal correct | 26/53 | 16/53 |
| Above normal correct | 18/46 | 16/46 |
| Opposite extremes | 13 | 23 |
| Wet misses | 28 | 30 |
| Wet false alarms | 18 | 15 |
| Multiclass Brier score | 0.5996 | 0.5870 |
| CHIRPS v3 category hits | 54/144 | 50/144 |
| GPCP category hits | 49/144 | 39/144 |

Nine misses became hits and sixteen earlier hits were lost. Ten of those losses were near-normal months. Among observed wet months, dry calls increased from five to sixteen. The trial improved dry-month detection at a cost. Both Sindh and Punjab lost one hit, KP lost two and Balochistan lost three. The two newest monsoons contain only eight distinct target months. Nearby sites share weather systems. Neither the development gain nor this test establishes future performance. These are replays reconstructed from archived inputs.

## Why the test lost ground

August 2025 accounts for four of the seven net lost hits. The coastal and Arabian Sea rainfall forecasts were about 16 mm below normal, while the northern plains forecast was about 15 mm above normal. Combining them reduced the relative weight of the wet category by the same factor at all 18 points. The trial called just one point wet. ERA5 classified eleven as wet.

| August 2025 | ERA5 wet threshold | ERA5 total | Main → trial | CHIRPS v3 | GPCP |
| --- | ---: | ---: | --- | --- | --- |
| Hyderabad | 61.23 mm | 78.0 mm | Wet → dry | Wet | Wet |
| Multan | 74.87 mm | 78.9 mm | Wet → dry | Wet | Near |
| Panjgur | 1.37 mm | 8.6 mm | Wet → dry | Wet | Wet |
| Khuzdar | 25.40 mm | 33.0 mm | Wet → dry | Wet | Wet |

These are the four lost calls for that month. The three reference grids use their own historical thresholds. Removing any one of the eight test months in turn still leaves the trial three to eight hits behind on the remaining seven. This is a sensitivity check on fixed predictions. The reported test keeps all eight months. See results/Monthly-diagnostics.csv.

## What changed

- The 24-hour TJ Rain 5.6 engine and weather loader are byte-identical to the supplied TMD 2.7 APK. The native classes, original rain model, 30-day data and temperature model also retain their original bytes. UI text identifies this as a separate test build.
- The 2.8 monthly comparison is isolated in app/assets/summer.js. It runs only for an eligible next-month June–September Pakistan forecast. app/assets/lab.js handles the prospective log and verification. No trial score or later observation is fed back into either model.
- In the app, the original monthly probabilities come from the existing model. The trial requires prior-month ERSST, the local and basin NMME fields and the new rainfall summaries from the same issue. It refuses missing or misdated guidance. Weather, maps and export calculations use the original path.
- Seasonal → Review compares both versions at every point. The original 2.6 versus 2.7 study remains available there. The new 18-point log is separate from the earlier per-location first-run log. Cached records stay local. New snapshots are written only when the tab is open, so months without a full batch will be missing from prospective scores. The web report accepts a single 18-point CSV batch and checks dates, duplicate sites, thresholds and probabilities. It cannot authenticate pasted text.

## Model and leakage checks

The trial uses three monthly forecast departures in mm. Each rectangular average uses the integer one-degree grid centres inside the stated bounds. For each of the two NOAA grids, issue index 0 represents the issue month and index 1 the following target. All three fields are forecasts. CFSv2 also contributes to NMME, so these terms share information.

| Variable | Model and period | Bounds | Scale |
| --- | --- | --- | ---: |
| Coast | CFSv2, target | 20–24°N, 61–67°E | 16 mm |
| Arabian Sea | NMME, target | 14–23°N, 57–71°E | 16 mm |
| Northern plains | NMME, issue month | 29–33°N, 71–75°E | 18 mm |

Divide each anomaly by its scale and clamp to ±1.5. Multiply the mean by 0.55 and clamp to ±0.55. If this is positive but any input is nonpositive, set the adjustment to zero. Multiply the old three probabilities by exp(−adjustment), 1 and exp(adjustment), then normalize. The dry-month rule reflects a deficit in 2.7 dry hits. No location, event date, storm track or verification label selects the adjustment.

The category boundaries are the linearly interpolated one-third and two-thirds quantiles for that point and calendar month in 1981–2010. Equality belongs to near normal. A zero-probability class stays at zero. Ties use the first maximum. The amount uses the 2.7 within-class distribution of historical months. A weighted mean can land in another category. MAE is the mean absolute difference in mm. Brier is the case average of the sum of squared differences from the three-element outcome vector. Lower is better on both.

We explored regional summaries of NMME and CFSv2 rainfall, NMME temperature, different weights, constraints on wet adjustments and alternative strengths. Earlier 2018–20 relationships were exploratory. The retained rule was chosen using the known 2021–24 development results. The comparison CSV records the principal alternatives. Eighteen of the 19 additional development hits came in 2021. Treat the development score as a tuning result.

The original historical forest used for the 2.7 study was absent from the supplied APK. The earlier calculation consequently starts with the archived 2.7 probabilities, normalized for rounding, and archived 2.7 amount. The 2024 operating forest is used only for predictions after 2024 in the paired replay. The two windows cannot be pooled as an independent performance claim.

The 144 newer cases were computed and hashed before obtaining the verifying 2025–26 observations. The forecast code takes the original point histories ending in December 2024 and trims the climate index arrays at each issue. The app preserves the original index lags. ERSST is from the month before issue. Both NOAA files are from the issue month. Data are archived versions and can contain later revisions. No claim is made about exact availability on the first day of issue. The hashes allow change detection. They have no third-party timestamp.

## Future testing

The next test should examine the loss of near-normal calls and the higher number of wet-to-dry reversals. Keep the current pair as the control. A new rule selected after reviewing the 2025–26 scores will need another untouched set of years. An 18-point monsoon gives 72 paired forecasts if every month is captured. The first 90% crossing then requires 65 hits. One monsoon would still give little information about year-to-year stability.

## Sources and attribution

- User-supplied TMD 2.7 distribution, including earlier forecasts, climate series, site histories, baseline thresholds, ERA5 daily values and compiled Android resources. The accompanying app retains the existing attribution and licence notices.
- [Open-Meteo historical weather API](https://open-meteo.com/en/docs/historical-weather-api), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Contains modified Copernicus Climate Change Service information from 2026. ERA5 daily precipitation, Asia/Karachi. All 72 refreshed 2024 monthly totals matched the original values. The new eight months cover 4,392 complete point-days. The European Commission and ECMWF are not responsible for use of Copernicus information.
- [NOAA CPC NMME archive](https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/), [NOAA NCEI ERSST v5](https://www.ncei.noaa.gov/pub/data/cmb/ersst/v5/ascii/) and the original [NOAA PSL climate indices](https://psl.noaa.gov/data/climateindices/list/). Earlier GRIB products were excluded because of time-axis differences. NetCDF coordinates, issue dates, units and target months were checked. The 576 local NMME and CFSv2 values for 2021–24 matched the prior archive at its 0.001 mm precision.
- [UCSB Climate Hazards Center CHIRPS v3](https://www.chc.ucsb.edu/data/chirps3), final monthly 0.05° central pixel and the original per-point 1981–2010 thresholds. All 18 June 2024 control values matched within 0.001 mm.
- [Global Precipitation Climatology Project](https://psl.noaa.gov/data/gridded/data.gpcp.html), monthly 2.5° estimates provided by NOAA PSL, Boulder, Colorado, USA. Nearest cell mean daily rate multiplied by the number of days. All 72 control values matched within 0.001 mm. GPCP cutoffs were independently recomputed. CHIRPS and GPCP shared the ERA5 category on 75 and 62 of 144 newer cases respectively. These gridded products may share inputs. They are sensitivity checks only.

See REPLAY.md for the executable steps, raw-source options and Android packaging.

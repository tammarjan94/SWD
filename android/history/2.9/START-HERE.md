# TMD 2.9.1 | Monsoon research edition

Open **TMD-2.9.1.html** in a current browser. The file works offline, including the original 2.9 Seasonal tab. The new calculation is a research option. The active seasonal forecast stays on 2.7. The prior README, Install and REPLAY files remain the original 2.9 documentation. The Android APK is the archived 2.9 Lab build. It had a WebView startup failure in prior emulator testing. This update ships as a browser tool, with no replacement APK.

**90% was not achieved.** The experimental NOAA-based model got four more cases right than 2.7 in 2025–26 and nine fewer in 2021–24. Its stronger wet detection came with extra false alarms. This is an internal TMD calculation based on public forecasts.

## Monthly results

The target is one vote for every site and month using the original local 1981–2010 ERA5 terciles. A forecast uses the preceding calendar month. Actual lead days may be fewer than 30. Keep the 432 cases, including zero totals, narrow margins and satellite disagreements.

| Model | 2021–24 | 2025–26 | All years | Recent Brier | Recent CHIRPS | Recent GPCP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.7 main | 129/288 | 76/144 | 205/432 | 0.5996 | 54 | 49 |
| 2.8 | 148/288 | 69/144 | 217/432 | 0.5870 | 50 | 39 |
| 2.9 | 149/288 | 74/144 | 223/432 | 0.5855 | 55 | 48 |
| NOAA trial | 120/288 | 80/144 | 200/432 | 0.6125 | 68 | 55 |
| New blend | 137/288 | 73/144 | 210/432 | 0.5912 | 53 | 47 |
| 90% minimum | 260 | 130 | 389 | | | |

The datasets were known to the developer. Each 2021–24 forecast uses a fit through the previous summer. Both recent years use the same fit ending in 2024. Previous TMD versions retain their original histories and tuning. There are only eight recent target months. Scores at nearby sites are correlated. A lower Brier score indicates smaller probability errors.

| Recent ERA5 match | 2.7 main | NOAA trial | Recovered | Lost |
| --- | ---: | ---: | ---: | ---: |
| Punjab | 16/32 | 20/32 | 9 | 5 |
| Sindh | 17/32 | 18/32 | 2 | 1 |
| Balochistan | 25/40 | 26/40 | 2 | 1 |
| KP | 18/40 | 16/40 | 9 | 11 |

The trial scored 39/72 in 2025 and 41/72 in 2026. The main model scored 33 and 43. The trial identified 32/46 wet months, compared with 18/46 for 2.7. It produced 29 false wet alarms versus 18. Near-normal hits fell from 26/53 to 13/53. Removing August 2025 from both would eliminate the four-hit advantage. The official score keeps August.

Of the 58 cases missed by 2.7, 2.8 and 2.9, the new fit recovered 13. All three verification grids support ten of those recoveries. Of 45 remaining misses, the grids agree on 14. Even perfect hindsight selection among the four available class calls could only get 99/144 on this sample. That is a limit on choosing between those calls. Other inputs or predictions can produce other results. No upgrade was enabled.

## What the experts contributed

The 25 May 2024 report is for June–September as a whole. It contains 36 forecasts for each of 64 locations. There is no valid direct contest between one four-month forecast and four TMD monthly issues. The 2024 station observations and the full 36-person ranking are available in results/experts/Panel-2024.

Umair Dero described a wetter south and variable north. Ghulam Murtaza discussed a more southwesterly tendency of Bay of Bengal systems. Umar Muhammad Tariq’s station averages suggest a north–south contrast. The report does not give equations sufficient to reproduce their individual decisions. The new monthly experiment uses regional rainfall guidance to test those ideas. It does not reuse a person’s 2024 numbers to predict other dates.

| 2024 forecast | Gauges | CHIRP | CHIRPS | GPCC |
| --- | ---: | ---: | ---: | ---: |
| Published mean | 21/45 | 33/64 | 37/64 | 31/64 |
| Umar Muhammad Tariq | 22/45 | 33/64 | 35/64 | 35/64 |
| Umair Dero | 25/45 | 22/64 | 29/64 | 30/64 |
| Ghulam Murtaza | 20/45 | 30/64 | 41/64 | 27/64 |
| Median of these three | 24/45 | 32/64 | 39/64 | 36/64 |
| Median of all 36 | 17/45 | 33/64 | 33/64 | 27/64 |
| May NMME benchmark | 19/45 | 19/64 | 21/64 | 18/64 |
| May model group median | 13/45 | 24/64 | 20/64 | 12/64 |

The three experts were chosen after seeing 2024 results. The median is the middle departure at each site. It corrected five panel misses and lost two correct calls. The three agreed at 22 locations. At 20 of those with classifiable gauges they scored 15/20. Reporting only that subset would omit 25 other verifiable sites. Restricting normals to the original PDF puts Umair Dero and Waseem Laghari level at 22/39. The ground comparison has 36 complete totals and nine conclusive categories. It omits 19 unresolved sites.

The six-year seasonal comparison uses the four target leads of each May file. The May 2024 sources are dated 7 May. These experimental departures divide the summed forecast anomaly in mm by each site's fixed 1991–2020 CHIRPS normal. Forecasts are bounded below at −100%. NOAA’s model climatologies, station normals and satellite normals differ. CHIRPS therefore also supplies the historical scaling for these forecasts. No target-year rainfall is used for this scaling. On the 384 site-seasons in 2021–26, NMME matched 138 CHIRP categories and 137 CHIRPS categories. The median of model groups matched 131 and 126. Constant normal matched 83 and 79. The five categories follow the original outlook. These results are separate from the monthly target.

## Using the browser tool

- **Monthly** compares models and lets you filter by region, period, month and reference. Select Recovered or Lost to inspect the changes against 2.7. The CSV includes the full time and region selection. Search and result filters affect the visible cards only.
- **Experts 2024** compares the three people, the panel, two medians and May benchmarks. **May outlook** checks the model forecasts at all 64 locations in each of six seasons.
- **Seasonal app** opens the prior seasonal tool. Live requests are off by default. Provider access can be restricted in some browsers. Keep a separate copy of each original 18-site TMD 2.9 export.
- **New issue** reads individual precipitation anomaly means from one NOAA issue, with an optional unverified 18-row TMD 2.9 CSV. The individual model trial runs without that CSV. The blend requires it. Select all supported individual models from the issue directory. The combined NMME file would count the same guidance twice. Unknown grids, dates and units are rejected. The file roster can change between years.
- The first complete saved issue for each target stays in this browser profile. Export its JSON immediately. Keep it and the original control batch separately. A replay cannot be saved as current. Local device dates and file hashes cannot prove the date of issue. Later exports with observed values go into verification only.
- Use the original rules in Pending.md for 2027 and 2028. Record every expected month and site, including missed issues. Each year needs at least 65/72 exact hits, higher accuracy and a lower Brier score than 2.7. No incomplete season can pass. No automatic promotion is enabled.

See research/experts/REPLAY.md for data sources, software, test commands, limitations and the additional saved-issue checker. All files listed in the original CONTENTS.sha256 remain unchanged, including the TJ Rain 5.6 engine and loader. The new delivery manifest is PACKAGE.sha256.

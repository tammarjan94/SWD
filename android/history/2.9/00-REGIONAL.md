# TMD 2.9.2 • Regional Monsoon

Open **TMD-2.9.2-Regional.html** in a current browser. It runs offline. The main screen starts on Sindh. Choose a province and tap the map or an area name. Each discussion explains the supporting and opposing signals in Roman Urdu. **TMD-2.9.2-Outlook-2027.pdf** is the seven-page bulletin.

This release extends the supplied TMD project. All original 2.9.1 files remain in their original locations for reproducibility. The older entry points use their previous geography. Their operating seasonal model remains 2.7. The new standalone regional entry point has no city forecast mode. There is no new APK. The earlier Lab APK has a documented WebView startup problem. The TJ Rain 5.6 engine, loader and daily tab retain their original bytes.

## What the outlook means

The 7 December 2026 NOAA guidance supports an early **June–August 2027** estimate. The September slot in the December NMME grids is blank across the study area. It is excluded. A full June–September outlook needs the May issue. The previous-calendar-month calculation is a separate test. The forecast weights indicate a ranking, not demonstrated accuracy. Local extremes cannot be inferred from an area total.

The experiment groups 138 WFP districts into 20 custom areas. It also computes four province means from their entire footprints. Within a province the five footprints partition the land. A single region can receive much less rainfall than the province normal would suggest. For example GPCC placed Sindh in its upper third and Lower Sindh in its lower third in June 2026. The monthly groups forecast missed Lower Sindh. Other reference datasets differed about the province.

## Has the regional approach helped?

Using the same 96 province targets in 2021–26, a control averaging the archived 2.9.1 probabilities by province got 44 GPCC cases right. Refitting the same three class designs on area rainfall got 51. The difference is seven cases, five of them in Balochistan. A constant Above forecast got 55 of 96 and 245 of 480 sub-region cases. The six-year experiment therefore gives no basis for declaring a general improvement. Geography, training labels and input averaging changed together. This control is defined retrospectively.

| Monthly groups, 2021–26 | GPCC province | GPCC sub-regions | CHIRPS sub-regions | GPCP sub-regions |
| --- | ---: | ---: | ---: | ---: |
| Sindh | 15/24 | 69/120 | 63/120 | 70/120 |
| Punjab | 13/24 | 59/120 | 61/120 | 57/120 |
| KPK | 9/24 | 42/120 | 52/120 | 56/120 |
| Balochistan | 14/24 | 60/120 | 63/120 | 68/120 |
| Four provinces | 51/96 | 230/480 | 239/480 | 251/480 |

The 2025–26 results were 20/32 provinces and 81/160 sub-regions against GPCC. The longer-lead December forecast of the following June–August total matched 12/24 provinces and 58/120 sub-regions. The requested 90% was not reached. The app also shows the NMME-only monthly comparison and the May outlook. The earlier 18-site ERA5 percentages measure a different outcome.

## Using the browser

- **Outlook** presents the current snapshot and earlier summers. The lead selector separates the December total, December monthly guidance, previous-month model families, previous-month NMME and the May total. Check the displayed summer when changing lead. The previous-month and May archives end with 2026.
- **Backtest** defaults to the area adaptation of TMD 2.9.1. Select whole provinces or sub-regions. Compare the same forecasts against GPCC, CHIRPS or GPCP. Choose Misses only to inspect failures. Tap an area to see the original call, thresholds and all three totals. CSV export follows the visible selection.
- **Method** links the reasoning to the 2024 expert discussion. The conditional watch list does not assert a particular storm path, onset, flood or number of systems.
- **New issue** reads NOAA CPC anomaly files from the same issue. In model family mode select all individual prate means, omitting the aggregate NMME. In aggregate mode select NMME prate, tmp2m, tmpsfc and optionally z200. Files must use the original names, classic grid and units. The next eligible issue for the full 2027 outlook is May 2027. Save the 24-area CSV and original input files before leaving the outlook. The import is a local calculation. It does not authenticate or save an issue automatically. The original 2.9.1 tools remain available for archived forecasts.

Use regional/METHOD.md for model details, links and replay commands. The accompanying REGIONAL.sha256 covers the full package except itself.

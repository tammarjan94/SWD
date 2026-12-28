# Regional rainfall outlook 2027

Issued as a research outlook in December 2026. The fixed outlook, the preceding-month updates and the older research results have separate records.

## Geography and forecast periods

The four provincial aggregates cover Sindh, Punjab, Khyber Pakhtunkhwa and Balochistan. Each province has five non-overlapping regional groups. The [district list](data/Districts.csv) fixes the boundaries before scoring. Groups are TMD conventions. They are not official forecast districts. All 138 district features in these four provinces in the source snapshot have exactly one assignment. Area-weighted rainfall is aggregated before categorising. A province does not vote across cities or categories. Maps simplify the boundaries for display. A large regional amount can coexist with local deficits.

| View | Months | Model coverage from December 2026 |
|---|---|---|
| Full year | January–December | January–August plus history for the remaining months |
| WD / winter | January, February, December | January–February total and separate December estimate |
| Pre-monsoon | March–May | Three model months |
| Monsoon | June–September | June–August plus a historical contribution to the seasonal category |
| Post-monsoon | October–November | Historical |
| Individual months | All twelve | January–August model plus history, then historical |

Calendar periods approximate overlapping weather regimes. December 2027 begins the next winter, so it is not added to the January–February 2027 total. Western disturbances also affect March. Winter here means total precipitation during WD season, including the water equivalent of snow where represented by the reference. This is not a forecast of individual WD counts or attribution of all winter rain to a particular system.

## Data used

1. [NOAA CPC North American Multi-Model Ensemble](https://www.cpc.ncep.noaa.gov/products/NMME/) and [official issue archive](https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/). This release uses 94 distinct issue months, from December 2018 to August 2026 and the December 2026 issue. The actual file creation date identifies the issue. At lead one the forecast comes from the preceding calendar month. The number of days varies. Regional mean anomalies in mm/s are multiplied by 86,400 and the actual number of target days. The December 2026 aggregate has blank zero fields for September–November over the area, and does not cover December 2027. None is treated as a zero rainfall forecast.
2. The five displayed model means are CFSv2, CanESM5, GEM5.2_NEMO, NCAR_CCSM4 and NCAR_CESM1. Some share a family. They are not independent members. The operational NMME mean is the primary model input. Counts and individual values are diagnostic.
3. [NOAA PSL Niño 3.4](https://psl.noaa.gov/data/correlation/nina34.anom.data), ERSST v6, 1981–2010 anomalies. August through October of the preceding year provide the last Pacific indicators used in the December calculation. Retrospective indices and observations may contain later data revisions.
4. [DWD GPCC monthly analysis v2025, 0.25°](https://opendata.dwd.de/climate_environment/GPCC/GPCC_Precipitation_Analysis_Monthly/Version_2025/025_degree/). GPCC is a gauge-based gridded reference. It is not station truth at every location.
5. [CHIRPS v3, 0.05°](https://www.chc.ucsb.edu/data/chirps3) and [GPCP monthly, 2.5° from NOAA PSL](https://psl.noaa.gov/data/gridded/data.gpcp.html). These satellite and gauge blends are scored separately. They can share observations, and GPCP cells can span multiple regions. Agreement is not three independent confirmations. The GPCP rate is converted to mm per calendar month. Satellite coverage includes 1981–2010 normals, 2019–September 2026 verification and June–September in 2011–18.
6. [WFP CO Pakistan via HDX](https://data.humdata.org/dataset/cod-ab-pak), September 2024 boundaries under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/), grouped, rasterised and simplified by TMD. Source file from the [HDX archive](https://data.humdata.org/dataset/a64d1ff2-7158-48c7-887d-6af69ce21906/resource/65ca8eca-f530-41c7-ba74-460881fc66eb/download/pak_admin_boundaries.geojson.zip). The fractional contributions to each native grid cell are computed from spherical areas of 0.01° subcells. Use the stored weights when reproducing results. A valid reference requires over 80% coverage of the assigned area. No forecast cell is imputed.

## Three distinct category scores

For every product, region and window, compute the distribution of the same full window in 1981–2010. The lower and upper terciles use linearly interpolated quantiles. Below is strictly less than the lower cut. Above is strictly greater than the upper cut. Equality is near. This matters for dry months with many zeros. The outputs are normalised model weights and have not been independently calibrated as event probabilities.

For a target year y, rank earlier target years from 1981 to y minus two by squared distance of the preceding August–October Niño 3.4 mean plus half the squared difference in its August-to-October change. Ten nearest target years contribute their GPCC categories. The December prior is half their frequency and half the local 30-year climate frequency. This excludes the incomplete preceding rainfall year. The monthly update uses only climate frequencies as its prior.

Let a and b be available NMME rainfall anomalies summed over the covered months, for the local area and the parent province. Divide each by its own full-window historical standard deviation, floored at 5 mm. Clip to ±2.5. Combine them as x = 0.8a + 0.2b. The attenuation s is the fraction of months covered divided by 1 + 0.1 times the mean lead minus one, with parentheses as shown below.

```text
s = (covered months / total months) / (1 + 0.1 × (mean lead − 1))
Below adjustment = s × (0.60 × max(−x,0) − 0.32 × max(x,0))
Near adjustment  = s × (0.10 − 0.32 × |x| − 0.10 × |a−b|)
Above adjustment = s × (0.55 × max(x,0) − 0.38 × max(−x,0))
```

For each category, multiply its starting odds by the exponential of its adjustment, convert back to a probability and normalise the three values to sum to one. Largest weight wins. Exact ties prefer Near and then Below. The interface flags a gap under five percentage points as a close call. If the two leading weights differ by less than 0.05 percentage points they are shown as tied to display precision. When no model fields are available, the historical prior stands alone. The coefficients are fixed research choices, not a claim of optimality. They have not been tuned to hit the requested target.

The weighted rainfall estimate is the mean of the three GPCC within-class means multiplied by their respective weights and summed. It can be in another tercile than the leading class. Totals are calculated directly for their full periods and are not sums of the displayed expected monthly values. A hybrid forecast uses the full-period historical distribution plus an attenuated anomaly for the months with guidance. It does not manufacture a September NMME forecast or assign a specific storm to September.

## Interpretation and limits

The user-supplied Grand Weather Alliance outlook of 25 May 2024 informed the discussion of the north–south contrast, Bay of Bengal tracks, western disturbances, upper-level circulation, land heating and moisture supply. TMD uses original regional text. The explanatory box identifies what actually drives the forecast. Air, sea, gradient and 200 hPa height anomalies provide context only. A sea surface gradient proxy is not an official IOD forecast. No reliable timing is inferred for the MJO, the Tibetan High, the Somali jet or individual lows from these monthly fields. The 2024 panel used five classes and different normals. Its results are kept separate. The archived panel report includes the station coverage caveats.

The reporting seasons draw on [Pakistan Meteorological Department climate indicators](https://www.pmd.gov.pk/cc%20indicators.pdf). Their natural boundaries move with onset and withdrawal. [Hunt and co-authors, 2025](https://wcd.copernicus.org/articles/6/43/2025/) discuss the jet and peak December–March WD activity. [An evaluation of summer rainfall in Pakistan](https://doi.org/10.1002/joc.6535) assesses model skill over a different region and July–August target. [Research on state-dependent monsoon predictability](https://www.nature.com/articles/s41467-023-42377-1) provides motivation to test climate states rather than assume a stable relationship. These publications do not validate TMD’s coefficients or establish a hit rate for this app.

## Verification protocol

The new replays include 93 target months per area in each of two experiments, plus 38 period totals per area. The 1,872 earlier regional cases use five other experiments. There are 7,248 combinations across overlapping windows. Do not report a pooled hit rate across those experiments. Region and province scores have separate denominators. Years and adjacent areas share weather, so the rows are not independent. There are only eight completed monsoons in the new replay.

[Scores](Scores.csv) reports accuracy and all three constant-category benchmarks. The multicategory Brier score is the mean sum of squared differences from the three observed indicator values. Lower scores are better. The climate benchmark uses the matching product and area frequencies. [Matched comparisons](Matched-windows.csv) give improvements and regressions for common target periods. [History-only replay](History-only.csv) removes all NMME inputs for a longer 2012–2026 hindcast. Re-running with a future input perturbation checks that future records do not affect the issue. These are development replays using archived data, not prospective verification. The 2027 outcome is unknown. Keep the original forecast unchanged and score the subsequent update separately.

## Reproduction

The regional extracts are included. From the project root, use Python 3.11 or later and NumPy. No network is needed for the following steps.

```sh
python3 annual/brief.py
python3 annual/scores.py
python3 annual/audit.py
python3 annual/season_check.py
python3 annual/report.py
```

For raw-data reconstruction, install SciPy, netCDF4, rasterio and Shapely 2. Supply the boundary ZIP as admin.zip in a work folder and run geometry.py from annual with the work folder as its argument. The checked-in geometry and weights are already available. The download helper retrieves the matching NOAA, GPCP and DWD archives to a raw folder. Run chirps.py inside raw. The earlier TMD summer extracts in data/summer.json are carried forward from history/2.9/regional/data/observed.json. The earlier acquisition scripts and manifests are preserved there. Run extract.py from the project root with a product code (CPC, GPCC, GPCP or CHIRPS) followed by the absolute raw folder. Upstream files may be revised and downloads are large. Preserve a clean copy of the extracts before refreshing.

The Java replay uses a compatible Android org.json JAR (com.vaadin.external.google android-json 0.0.20131108.vaadin1, SHA-256 dfb7bae2f404cfe0b72b4d23944698cb716b7665171812a0a4d0f5926c0fac79), Java 17 or later and Eclipse ECJ. Set JSON_JAR and ECJ, then run checks/annual_java.sh with the CPC NMME December 2026 rainfall anomaly NetCDF file and signed APK as arguments. It checks grid errors, weights, archive filters and Python parity. A new package build needs the original publisher’s signing key to update an installed copy.

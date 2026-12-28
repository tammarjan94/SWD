# Regional rainfall verification · 28 December 2026

The original district file has 29 Sindh features in the WFP Pakistan September 2024 snapshot. These are analysis groups rather than official administrative divisions. The district register is districts.csv. Central contains Naushahro Feroze and Shaheed Benazir Abad. Eastern retains Matiari, Sanghar and Tando Allahyar. The five other subregions follow the existing calendar. Each district is counted exactly once. For the new split the areas are approximately 7,637 and 13,164 square kilometres respectively.

The 0.01 degree raster preserves the parent group's border precedence. Its two components reproduce the original Eastern NOAA and GPCC grid weights, cell by cell, to 0.00001 square kilometres. The province uses its original independent area mean. It never adds the Central result on top of Eastern. The simplified display polygons can differ slightly from the calculation grid.

Boundary source [WFP Pakistan via HDX](https://data.humdata.org/dataset/cod-ab-pak), adapted under [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). The original source manifests and attribution remain in android/annual. The extra derivation verified 46 inputs by hash. The local extracts in partition.json contain 549 months of GPCC v2025 rainfall from January 1981 to September 2026 and nine December NOAA NMME runs. The archive retains hashes and compact extracts instead of raw global downloads.

## New calendar comparison

The existing annual model uses the 1981–2010 GPCC reference and ten past Pacific analogues. Target years are withheld and analogues stop at least two years before each summer. All category hits below refer to the leading category. Expected rainfall is a probability-weighted mean. See calendar-replay.csv for every result, including misses.

| Calendar footprint | 2012–2018 history only | 2019–2026 December NMME + history | Mean absolute error, 2019–2026 |
|---|---:|---:|---:|
| Central | 2/7 | 4/8 | 214.4 mm |
| Eastern after split | 2/7 | 4/8 | 133.7 mm |

The Central calendar predicted 98.7 mm for 2022 versus 1,118.9 mm in GPCC. This extreme miss remains in the scores. Eight December cases give limited evidence. The new 2027 Central estimate of 140.4 mm and Eastern estimate of 215.2 mm were reconstructed on 28 December with the 7 December inputs. They were not live issues on 7 December. Overall Sindh's original 190.2 mm against 156.5 mm normal is unchanged. June–August have model guidance. September uses history.

## Frozen May verification

Nothing was fitted to the new geography. Existing ERA5, CHIRPS, GPCC, CHIRP and station cases retain their original six samples and missing observations. The 84 protected ERA5 hits all remain. ERA5 has 87/90 correct seasonal categories and 174/360 correct month categories in the reference-specific replay. Scores do not transfer to Central.

The original shares in source/areas.json aggregate the six predictions to Overall Sindh. The historical Eastern sample and its weight include the area now assigned to Central. The old GPCC thresholds and references are read separately for scoring. For 2012–2026, the shared method gets 12/15 seasonal and 34/60 monthly categories, with 8/15 seasonal amounts within 20% and 54.62 mm mean absolute seasonal error. The GPCC-specific comparison gets 13/15, 37/60, 9/15 and 37.84 mm respectively. All 150 estimates were compared with the supplied May area ledger to within 0.000001 mm. The browser uses the original frozen engine for both. Central has no independent frozen sample.

Run python ops/calendar_build.py to rebuild the split calendar from compact extracts and node ops/replay.cjs to check the province. Optional raw reconstruction uses python ops/fetch.py RAW then python ops/central.py RAW with NumPy 2.3.5, SciPy, netCDF4, Shapely 2 and rasterio. The offline parent checks use pandas 2.2.3. The source extracts for the province came from prior/input/areas.json and prior/output/area-ledger.csv inside the calibration research archive. Full official archives and earlier results remain separate.

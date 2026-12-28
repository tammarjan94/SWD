# Rebuilding the 2.9.1 research edition

The original 2.9 files retain their original paths. From this directory in an extracted working copy, run the following with Python 3.12, NumPy, SciPy and pandas. The tested versions were 3.12.16, 2.3.5, 1.17.0 and 2.2.3 respectively. Numerical libraries may change the final digits of a fit across platforms. Checksums deliberately flag every byte difference.

```bash
bash replay.sh
python3 browser.py
```

The first command checks the original project, locks and compact records, refits the three classes for five historical cutoffs, scores both tests, runs the time-boundary checks and rebuilds TMD-2.9.1.html. The second uses Playwright and Chromium. Set CHROMIUM to a local executable if necessary. Both commands work without external services. Use a working copy because the rebuild regenerates research outputs.

## Evidence

- The 25 May 2024 PDF, Sandhu Raza, Monsoon 2024 Forecast, was supplied by the user. The table on PDF pages 138–141 contains the 64 locations and 36 departures. The published mean and the 36 individual series in outlook2024.json come from the previous verification. That record includes station months, source tags, normals, bounds and gridded references. The station analysis and references are in the PDF under results/experts/Panel-2024. Rounded site coordinates limit precision.
- [NOAA CPC NMME archive](https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/) supplies 237 classic NetCDF precipitation forecast files from May to August 2019–26. They include 205 individual model means and 32 aggregate means. forecast.sha256 records exact sources. Directory listings are preserved under index. Source creation dates are checked against the issue month. An archive date is evidence of vintage, not proof of a specific live release hour. May 2018 individual files were labelled mm/day despite the previously documented rate inconsistency. The new fit starts in 2019.
- [CHIRP](https://www.chc.ucsb.edu/data/chirp) and [CHIRPS v3](https://www.chc.ucsb.edu/data/chirps3) provide separate satellite and blended estimates. satellite.sha256 contains 72 four-month raster sources. satellite.json retains 36 rows per product from 1991 through 2026 in outlook station order. Each site uses the valid cells among the four 0.05° pixels adjacent to the published point, with cosine latitude weights. All 384 CHIRPS site-seasons matched four monthly grids within 0.001 mm. The products share inputs.
- The original 432 records in results/2.9/Cases.csv retain their own local ERA5 labels and separate [CHIRPS](https://www.chc.ucsb.edu/data/chirps3) and [GPCP](https://psl.noaa.gov/data/gridded/data.gpcp.html) labels. Refer to the original METHODS.md for [Open-Meteo ERA5](https://open-meteo.com/en/docs/historical-weather-api), Copernicus attribution and licenses. New results derive from those records. Satellite outcomes are never predictive features.

## New monthly calculation

Read model.py and trial.js together. Decode the second forecast field from an issue whose first time index represents that issue month. Convert the precipitation rate to target-month mm. Sample the local grid by bilinear interpolation and average each geographic box from grids.py over integer degree centres. Average systems within their reporting group before comparing NCEP, NASA, NCAR, Canadian and GFDL means. There are four or five groups per historical issue. This is spread across model means. The separate C3S member workflow remains pending under the original 2.9 notes.

Local and province anomalies, north–south contrast, the Arabian Sea, Gujarat, Rajasthan and the Bay are standardized by fixed scales. Latitude weights the southern and northern signals continuously. These signals describe forecast rainfall patterns and do not identify a storm trajectory. Each binary fit has a separate design, fixed climatological log odds and ridge penalty 24. Below uses negative local and regional signals and agreement on deficits. Near uses magnitudes, spread and disagreement. Above uses positive local and regional evidence and the Bay signal. Normalize the three scores. The first maximum wins ties. Rain estimates use probability-weighted historical class means. The blend uses the unchanged main estimate if it vetoes a switch. Missing historical guidance would retain the main call. Every archived issue had adequate inputs.

The recent NOAA trial is labelled raw in the CSV files. It is already fitted. The name distinguishes it from the new blend, labelled 291. The full set of model outputs is in Monthly-cases.csv. Monthly-changes.csv contains the blend switches. NOAA-changes.csv contains the individual trial switches. Model suffixes 27, 28 and 29 indicate the frozen versions. Monthly classes 0, 1 and 2 represent below, near and above. Seasonal classes 0 through 4 run from deficit to exceptional. Rows marked omit are sensitivity tests, excluded from headline scores. Averages and proportions are computed over individual cases. Outputs are retrospective and cannot demonstrate future accuracy.

## Optional repeat from downloaded data

The two SHA256 lists give the file hash and exact HTTPS URL, one pair per line. Supply files under their original basenames. Recheck hashes before any refresh. Use fresh directories because archives may be revised. Raster checks also require rasterio. The existing raw and multi directory names below stand for local cache folders.

```bash
python3 grids.py index /path/to/raw /path/to/multi
python3 satellite.py /path/to/season-grids --monthly /path/to/month-grids
bash replay.sh
```

For Node parity checks, create a scratch folder containing raw for the CFSv2 files and next/multi for the other individual models. The browser integration tests also require the original monthly CHIRPS and GPCP files in verify. The example path must point at these folders. No real forecast is created by this test.

```bash
export TMP_RUN=/path/to/scratch
python3 -c 'import os,build; build.save(build.Path(os.environ["TMP_RUN"])/"next"/"meta.json",build.meta())'
node trial_test.js "$TMP_RUN/next/meta.json" "$TMP_RUN/raw" "$TMP_RUN/next/multi"
python3 browser.py "$TMP_RUN"
python3 verify_test.py "$TMP_RUN/verify" "$TMP_RUN/next/pair.csv" "$TMP_RUN/next/simulated.json"
```

## Checking a new issue

After the target is complete, use the original Seasonal app verification and export the verified 18-site TMD 2.9 CSV. The new checker needs netCDF4 and rasterio as well as the compact dependencies. Supply the trial JSON, the original verified export and the grid directory that contains the month's CHIRPS COG and gpcp.nc. Add --download to fetch missing grids. Use a fresh results filename.

```bash
python3 verify.py first-issue.json verified.csv month-grids checked.csv
```

The checker retains the original 18 sites and pending ERA5 rows. It rejects a replay receipt, checks the target and roster, and compares the control probabilities if the new issue was paired. The hashes in the receipt identify inputs for later review. They do not authenticate the export or establish release time. Keep original copies outside the device. The test under a simulated May 2025 date used 18 real June 2025 archive records. No production phone, background capture or live future season has been tested.

# Reproducing the TMD 2.9 Lab studies

Extract the **source ZIP** into a working directory and use Bash inside TMD-2.9. Retain an unmodified copy. The replay commands regenerate outputs in the working directory. The app ZIP is for reading and running the Lab versions.

## Original and 2.9 comparisons

Python 3.12.16, Node 24.24.0 and GNU sha256sum were used. This part uses standard libraries and the bundled small samples. The updated report consumes the two stored supplemental prediction tables.

```bash
bash research/replay.sh
```

This checks the signed APK hash, 104 original files, the original 2.8 forecast snapshot, the 2.9 forecast lock, all 432 comparisons and 122 grouped scores. The former 2.8 APK is excluded. Its checksum and the prior README, changed source copies, test logs and build instructions remain under history/2.8. Other unchanged files are in their original locations. The supplied TMD-2.8.zip had SHA-256 fa826e44f815f93116e1af9bb3151029dd2716718b68a1e57d9283a4678df921.

The 2.9 manifest research/forecast29.sha256 has checksum f25bbe28db916b8f9fc47f3c1abaf359d451d2c7d330b93081f13f272001b694. No external timestamp is implied. To repeat the TJ Rain regression with the separately extracted 2.8 project next to this folder, run these commands.

```bash
node tests/daily.js ../TMD-2.8/app/assets
sha256sum -c results/unchanged.sha256
```

## Additional experiments

Install the Python packages listed in research/ensemble/requirements.txt in your own environment. Set a single BLAS thread for reproducible fits. The C3S plan command reads the stored official constraints and makes no network calls.

```bash
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
(cd research/ensemble && sha256sum -c experiment.sha256 && sha256sum -c mjo.sha256)
python3 research/ensemble/evaluate.py
python3 research/ensemble/mjo.py
python3 research/ensemble/c3s.py plan
node research/ensemble/units.js
python3 tests/ensemble.py
python3 research/report29.py
```

The first study uses real CPC forecasts and departures from the bundled compact files. The MJO ablation uses saved daily-index summaries. The C3S unit checks use generated fixtures. They do not contact providers. Consult results/ensemble/checks.txt. The supplied research is kept under research/submitted. The original ten results are checked with the following commands in a temporary copy. The oracle diagnostic uses same-month observations and never enters a forecast.

```bash
work=$(mktemp -d)
cp research/submitted/*.py "$work/"
mkdir "$work/results"
python3 "$work/diagnose.py" "$PWD" > "$work/results/diagnose.txt"
python3 "$work/experiment.py" "$PWD"
python3 "$work/province_month.py" "$PWD"
python3 "$work/extra_metrics.py" "$PWD"
python3 "$work/oracle_ceiling.py" "$PWD"
manifest="$PWD/results/replication/original.sha256"
(cd "$work" && sha256sum -c "$manifest")
python3 research/submitted/next/forecast3.py --selftest
```

## Full C3S member test when authorized data are available

The workspace had no configured CDS client credentials. Raw C3S grids are absent. No operational C3S score is reported. The corrected instrument is research/ensemble/c3s.py. It replaces the untested download and extraction assumptions in the submitted scripts. The 292 requests in results/ensemble/C3S-requests.json are a plan using the December 2026 constraints. Recheck provider catalogues before retrieval. The version names are fixed. The script expects one NetCDF file per job and stops on incompatible metadata or a missing planned file. No fallback-only table may be presented as fitted skill.

Use a local CDS account with both dataset terms already accepted. Keep any personal key in local CDS configuration, outside the project. Never paste a token in chat or add it to a ZIP. Fetch is optional and can involve large remote jobs. Score only reads the existing files and writes a new results directory.

```bash
python3 research/ensemble/c3s.py fetch --raw ../c3s
python3 research/ensemble/c3s.py score --raw ../c3s --output ../c3s-results
```

The evaluation records actual coverage, missing guidance, fitted years and hashes. It keeps fallback-only years in Cases.csv and also reports the fitted era separately. Assess the same 288 and 144 cases against 2.7. A blind test requires new issue-time records.

## Optional raw archive refresh

Run these in a fresh copy. The archive sources can be revised. Downloads require curl and provider availability. The compact study does not require this step. Recheck any differences before accepting updated numbers.

```bash
python3 research/download.py ../raw
python3 research/sample.py ../raw
python3 research/crosscheck.py ../verify --download
python3 research/verification.py ../verify
python3 research/transfer.py fetch ../offset
python3 research/transfer.py sample ../offset
python3 research/ensemble/probability_data.py ../probcache
python3 research/ensemble/member_data.py fetch ../grib-members
python3 research/ensemble/member_data.py full ../nc-members
python3 research/ensemble/member_data.py sample ../grib-members ../nc-members ../raw
curl -fsSL https://www.bom.gov.au/clim_data/IDCKGEM000/rmm.74toRealtime.txt -o ../rmm.txt
python3 research/ensemble/mjo.py ../rmm.txt
node tests/check.js ../raw ../TMD-2.8/app/assets
python3 tests/saved_month.py ../verify
```

Research-only NOAA samplers read byte ranges for the regional grid rather than storing full global fields. The sparse cache files are suitable only for their corresponding scripts. The compact JSON contains the source paths and regional checksums. The original 286 downloads are tracked in research/downloads29.sha256 relative to the parent of raw, verify and offset. Check matching resolutions, time units and issue metadata on any future revision.

The saved-month checker expects an unchanged export, the target's CHIRPS v3 COG and a monthly GPCP archive. The --download option fetches only absent inputs. Use a new directory to obtain a newer GPCP release. It never invents an ERA5 value from the other products. Its output CSV must have a new filename.

```bash
python3 research/saved_month.py ../batch.csv ../month-grids ../verification.csv --download
```

## Browser and APK testing

Python Playwright 1.62.0 was used with a Chromium executable. Set CHROMIUM to its absolute path if the default Playwright browser is unavailable. SHOTS can point to an existing screenshot directory. The last three commands expect the raw folders described above. App tests use intercepted responses. They do not constitute Android launch or live API verification.

```bash
python3 tests/previous.py
python3 tests/report.py
python3 tests/portable.py
python3 tests/browser.py
python3 tests/portable.py ../raw
python3 tests/browser.py ../raw ../verify
python3 tests/months.py ../raw
```

The compiled shell came with 2.8. Editable JS, CSS and HTML remain in app/assets. The original native Android source and production signing key were absent. Build with Android SDK Build Tools 34, Java and a local keystore. Put aapt, apksigner and zipalign on PATH. Supply TMD_KEYSTORE, TMD_ALIAS and TMD_PASSWORD through the build environment. The script expects one password for the key and keystore. After a local build, hashes of a newly signed APK differ.

```bash
bash build/build.sh trial
sha256sum -c TMD-2.9-Lab.apk.sha256
```

The Lab build uses a separate package and test identity. A different key cannot update the supplied test installation. The release path is reserved for the original certificate. No production update or private key is included. See results/2.9/device.txt for the WebView crash.

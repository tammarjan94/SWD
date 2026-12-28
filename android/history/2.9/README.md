# TMD 2.9 Lab

**Research checkpoint · 26 December 2026.** No tested model met 90% on the full task. TMD 2.7 remains the main seasonal forecast. The daily TJ Rain 5.6 engine and loader retain their original bytes. This work continues the supplied TMD 2.8 project.

Open **TMD-2.9-Monsoon.html** in a browser for the six-season comparison, including the new ensemble and MJO trials. Select a region and month or inspect the 58 shared recent misses. **TMD-2.9-Seasonal.html** runs the Seasonal tab separately and starts offline. The Android Lab package installed on an emulator, then Android WebView crashed during startup. No phone was tested. See Install.txt and results/2.9/device.txt.

## Decision

Every June–September month at all 18 Pakistan sites counts once. The forecast issue falls in the previous calendar month. Calendar lead can be less than 30 days. A hit means the predicted and ERA5 rainfall categories agree exactly. The two local 1981–2010 cutoffs use linearly interpolated one-third and two-thirds quantiles. Equality is near normal. The first maximum wins a probability tie. No point is discarded for low confidence or disagreement.

| Method | 2021–24, out of 288 | 2025–26, out of 144 | Recent Brier | Recent CHIRPS hits | Recent GPCP hits |
| --- | ---: | ---: | ---: | ---: | ---: |
| 90% minimum | 260 | 130 | | | |
| TMD 2.7 main | 129 | 76 (52.8%) | 0.5996 | 54 | 49 |
| TMD 2.8 trial | 148 | 69 (47.9%) | 0.5870 | 50 | 39 |
| TMD 2.9 trial | 149 | 74 (51.4%) | 0.5855 | 55 | 48 |
| NMME published probabilities | 106 | 63 (43.8%) | 0.6420 | 54 | 36 |
| NMME fitted probabilities | 97 | 61 (42.4%) | 0.6394 | 41 | 27 |
| CFSv2 individual members, short pilot | 115 | 61 (42.4%) | 0.6484 | 43 | 40 |
| Submitted class model | 107 | 67 (46.5%) | 0.6348 | 57 | 53 |
| Submitted class model with MJO | 104 | 65 (45.1%) | 0.6489 | 51 | 53 |

The original research archive lacked the older 2.7 study forest. The 2021–24 control uses the archived 2.7 predictions. The recent control uses the operating model fitted through 2024. The development years informed design. Both recent seasons were already visible in TMD 2.8. Treat these as retrospective comparisons. Eight recent target months give little information about variation between seasons. The three grids share some physical signals and may share observations.

The 2.9 trial improves on 2.8 by five recent hits but remains two behind the main model. It is 111 short of the development target and 56 short of the recent target. Its smaller Brier score reflects lower average probability error. Its mean absolute rainfall error is 26.68 mm, versus 29.70 mm for 2.7 and 26.53 mm for 2.8. Neither error measure replaces exact category accuracy.

| Observed category in 2025–26 | Total | 2.7 correct | 2.8 correct | 2.9 correct |
| --- | ---: | ---: | ---: | ---: |
| Below normal | 45 | 32 | 37 | 35 |
| Near normal | 53 | 26 | 16 | 18 |
| Above normal | 46 | 18 | 16 | 21 |

TMD 2.9 recovered seven 2.7 misses and lost nine correct calls. Eight losses were near-normal months. In August 2025 the regional check retained all seven original hits, including four lost by 2.8. In July 2026 it changed three correct near calls to dry at Rawalpindi, Lahore and Abbottabad. Omitting July 2026 would leave 2.9 one hit ahead. The official comparison includes that month.

| Region, TMD 2.9 replay | June | July | August | September | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Sindh | 5/8 | 3/8 | 5/8 | 5/8 | 18/32 |
| Punjab | 4/8 | 3/8 | 5/8 | 3/8 | 15/32 |
| KP | 7/10 | 3/10 | 4/10 | 4/10 | 18/40 |
| Balochistan | 5/10 | 6/10 | 7/10 | 5/10 | 23/40 |

The three original versions all missed 58 recent cases. Even hindsight selection from those three category calls could recover at most 86/144. That count applies only to those three choices. Of the 58, 27 were near, 25 wet and 6 dry. All reference products agreed in 24. July and September contributed 18 each. The daily data show the top three days contributed a median 70% of rainy site-month totals. Removing the wettest day would change 126/432 labels. That diagnostic never edits the observed series.

## What 2.9 changed

- The main 2.7 algorithm and 2.8 trial remain separate. The new module fits three penalized logistic models. Below uses local and regional deficits, near uses magnitude and disagreement, above uses positive local and basin signals. The models use location-specific prior odds. A local and northern-plains check limits changes under mixed guidance.
- Calibration uses the previous complete seasons starting in 2018 and ending by December 2024. The 25 blend comparisons and 180 candidate settings are recorded. The selected 149-hit rule retained six more near hits and lost six fewer earlier correct calls than a 152-hit alternative. The development gain is a tuning result.
- The forecast code excludes the verifying forecasts' outcomes. The 2.9 trial operates only at the 18 sites for eligible issues. The original features, maps, weather calculations and 2.7 main path remain available in the Android build. The browser edition contains only Seasonal. Android and browser storage are separate.
- Review stores one first complete batch of 18 forecasts for each target. Issued batches cannot be replaced by another forecast. Verification can fill missing ERA5 values later. The new standalone report accepts original 2.8 batches and 2.9 batches, keeps saved forecasts separate from replay and can check four monthly batches. Keep independent copies of real issues. Local timestamps and CSV values cannot authenticate their own origin.
- Both browser files have been tested with Chromium. Offline app checks replayed real downloaded NOAA inputs with simulated dates. The browser's live requests depend on access permissions and provider availability. No live Android service was validated.

## Independent research review

All ten result files from the second research package reproduced byte-for-byte. The 2001–20 lagged model with the most hits scored 539/1,440 (37.4%). The fixed frequencies gave 575/1,440 (39.9%). The earlier half of this check overlaps the reference period. Same-month index substitution is explicitly a diagnostic. Neither that test nor an idealized correlation calculation proves a universal accuracy ceiling.

One handoff inconsistency matters for implementation. The recent three-class evaluation selected regularization C = 0.003. Its supplied coefficient file used C = 0.02 and changes 28 calls, giving 63 instead of 67 correct. The matching export is in results/ensemble/selected-weights.json. The external code is retained under research/submitted in the source package. It never runs in the app.

**The full C3S TMD3 test is pending.** This workspace lacks a configured Copernicus CDS account. The request plan uses the official version-specific catalogue. The corrected code preserves unavailable cases, checks member coordinates and units and keeps the three class fits separate. The C3S checks used generated fixtures. The CFSv2 pilot above uses real NOAA data and a shorter training history. Its results apply only to that pilot.

See METHODS.md for new data, eligibility, uncertainty and references. Pending.md describes future evaluation. The source archive adds REPLAY.md, scripts and compact samples. The app bundle includes the comparison tables and test logs.

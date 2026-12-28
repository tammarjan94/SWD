# TMD monsoon forecasting: research findings and developer handoff
26 December 2026

## 0. Verdict
**90% exact three-class accuracy is not demonstrated, and I found no credible route to it for this task definition.** 260/288 and 130/144 were not reached by any tested method. No new algorithm here should replace TMD 2.7.

| Evidence (my runs) | Result |
|---|---|
| Correlation a calibrated forecast needs for 90% terciles (ideal Gaussian) | about 0.985 |
| Accuracy at r = 0.4 / 0.6 / 0.8 | 45.6% / 53.4% / 64.9% |
| CHIRPS category equals ERA5 category, 2021-26 | 241/432 (55.8%) |
| GPCP category equals ERA5 category, 2021-26 | 239/432 (55.3%) |
| ERA5 cell about 55 km away gives the same category | dev 231/288, replay 98/144 |
| True majority class of the other sites in the province, same month | dev 176/288, replay 48/144 |
| Models given the target month's actual indices (deliberate leakage) | 46-56% |
| Removing only the wettest day changes the month's category | 126/432 |

Limits of these numbers: none is a mathematical upper bound on all possible information. They show that 90% would need information far beyond any tested predictor, including knowledge of which individual storms will hit which grid cell.

## 1. Reproduction
I ran the READ-FIRST commands on a copy (Node 22.24, not 24). Forecast hashes checked OK, the JS tests passed and the regenerated `Scores.csv` is byte-identical. TJ Rain 5.6 is not in the packet; I did not touch it. Developer rule: record its SHA-256 before and after any change.

## 2. Why 2.7, 2.8 and 2.9 fail
1. **The target is mostly unpredictable at this lead.** A median 70% of a site-month's rain falls on its 3 wettest days. Weather-scale events cannot be placed a month ahead.
2. **The label itself is uncertain.** The three rainfall products disagree on the class in most cases (all three agree in only 174/432).
3. **Selection optimism.** `Selection.csv` holds 180 configurations tried on 2021-24. 2.9 reaches 51.7% there and 51.4% on already-seen 2025-26. For 2.8, 18 of its 19 extra development hits came from 2021.
4. **Tiny effective sample.** 144 replay cases are 8 target months with strongly related sites. The 2.9 fit (2018-2024) has 504 rows but only 28 target months, for 8-9 weights per class.
5. **Ensemble means only.** Spread and member fractions above or below model terciles are never used.
6. **Shared regional adjustments.** 2.8 shifted all 18 points with one factor (August 2025 lost heavily).
7. **Fixed 1981-2010 cuts.** Class frequencies swing widely (August 2024: 17 of 18 wet; August 2023: 14 of 18 dry). Keep the definition; model the shift.
8. **Mixed baseline vintage.** 2021-24 uses archived 2.7 probabilities because the historical forest is missing.

## 3. Walk-forward test of new signals
Fits use only years before the test year (frozen at end-2024 for 2025-26). Hyperparameters chosen on the 8 preceding walk-forward years. Index month = issue month minus 1. All 18 sites, 4 months. One run, no re-tuning after scores.

Caveats: indices are today's archive versions (optimistic); their definitions are not documented in the packet (developer must document them); 1981-2010 cuts and priors include target data for 2001-2010, as the fixed category definition implies; 2021-26 had already been seen by the packet authors.

|period|model|hits|n|%|Brier|B|N|A|95% lo|95% hi|
|---|---|---|---|---|---|---|---|---|---|---|
|long_2001_2020|climatology_1981_2010|575|1440|39.9|0.6263|364|211|0|34.4|45.7|
|long_2001_2020|trailing_climatology|525|1440|36.5|0.6455|109|314|102|33.5|39.6|
|long_2001_2020|ocean_logit|525|1440|36.5|0.6648|25|386|114|33.0|40.0|
|long_2001_2020|circulation_logit|501|1440|34.8|0.6671|36|373|92|31.6|38.0|
|long_2001_2020|land_moisture_logit|539|1440|37.4|0.6563|32|396|111|34.7|40.6|
|long_2001_2020|all_signals_logit|504|1440|35.0|0.6777|22|372|110|32.6|37.5|
|long_2001_2020|three_class_specific|510|1440|35.4|0.6612|15|420|75|32.8|38.0|
|long_2001_2020|random_forest|495|1440|34.4|0.6699|38|343|114|30.6|38.0|
|development_2021_2024|climatology_1981_2010|104|288|36.1|0.6633|73|31|0|23.6|50.7|
|development_2021_2024|trailing_climatology|108|288|37.5|0.664|43|33|32|25.7|49.3|
|development_2021_2024|ocean_logit|88|288|30.6|0.6896|29|43|16|21.5|40.3|
|development_2021_2024|circulation_logit|98|288|34.0|0.6824|31|35|32|23.3|45.5|
|development_2021_2024|land_moisture_logit|107|288|37.2|0.6636|27|55|25|26.0|47.2|
|development_2021_2024|all_signals_logit|77|288|26.7|0.7181|26|33|18|18.1|41.3|
|development_2021_2024|three_class_specific|107|288|37.2|0.6653|23|60|24|26.4|46.5|
|development_2021_2024|random_forest|97|288|33.7|0.6844|24|36|37|30.6|36.8|
|development_2021_2024|TMD27|129|288|44.8|0.6478|29|47|53|41.7|49.0|
|development_2021_2024|blend_TMD27_trailing|111|288|38.5|0.6513|32|44|35|30.6|44.4|
|development_2021_2024|TMD28|148|288|51.4|0.6112|52|36|60|42.0|62.2|
|development_2021_2024|blend_TMD28_trailing|132|288|45.8|0.6269|49|37|46|30.9|55.9|
|development_2021_2024|TMD29|149|288|51.7|0.6045|40|42|67|45.8|55.2|
|development_2021_2024|blend_TMD29_trailing|134|288|46.5|0.6193|45|43|46|33.7|56.2|
|replay_2025_2026|climatology_1981_2010|56|144|38.9|0.6471|39|17|0|NA|NA|
|replay_2025_2026|trailing_climatology|63|144|43.8|0.6414|21|24|18|NA|NA|
|replay_2025_2026|ocean_logit|68|144|47.2|0.6247|21|25|22|NA|NA|
|replay_2025_2026|circulation_logit|64|144|44.4|0.6365|14|36|14|NA|NA|
|replay_2025_2026|land_moisture_logit|66|144|45.8|0.6352|15|36|15|NA|NA|
|replay_2025_2026|all_signals_logit|63|144|43.8|0.6417|18|26|19|NA|NA|
|replay_2025_2026|three_class_specific|67|144|46.5|0.6348|16|34|17|NA|NA|
|replay_2025_2026|random_forest|69|144|47.9|0.6219|16|32|21|NA|NA|
|replay_2025_2026|TMD27|76|144|52.8|0.5996|32|26|18|NA|NA|
|replay_2025_2026|blend_TMD27_trailing|71|144|49.3|0.6149|24|27|20|NA|NA|
|replay_2025_2026|TMD28|69|144|47.9|0.587|37|16|16|NA|NA|
|replay_2025_2026|blend_TMD28_trailing|73|144|50.7|0.596|35|19|19|NA|NA|
|replay_2025_2026|TMD29|74|144|51.4|0.5855|35|18|21|NA|NA|
|replay_2025_2026|blend_TMD29_trailing|76|144|52.8|0.5929|35|19|22|NA|NA|

**Reading:** on 1,440 cases (2001-2020), no lagged-signal model beat plain climatology (39.9%, Brier 0.6263). On 2021-26, 2.7-2.9 score above the new statistical models. A fixed 50/50 blend of 2.9 with trailing climatology gives 76/144 on replay (ties 2.7) but loses 15 development hits, so it is not an improvement.

Rainfall MAE, wet misses, false alarms, dry/wet reversals, confusion counts and changes against 2.7 are in `results/walkforward_extra_metrics.csv`. Satellite checks (each product with its own cuts), 2021-24 / 2025-26: three-class model CHIRPS 114/288, 57/144, GPCP 103/288, 53/144; random forest CHIRPS 113, 57, GPCP 98, 59. TMD 2.9 replay: CHIRPS 55/144, GPCP 48/144. CHIRPS/GPCP values come from the packet; I could not download files here.

## 4. The three class algorithms (tested version, not for operation)
For class k in {below, near, above}, month m:

    x_std = clip((x - mean_train) / sd_train, -3, 3)     (missing x = mean_train)
    p_k*  = 1 / (1 + exp(-(b0_km + w_km . x_std)))       L2 logistic, C in {.003,.02,.1}
    P_k   = p_k* / (p_below* + p_near* + p_above*)
    call  = argmax P_k (first maximum)

Below features: nino, dmi, Iran, HeatLow, Westerly, Soil. Near: nino, Trough, JetLat, Tibet, Mascarene. Above: nino, dmi, BaySST, Arabian, Somali, Easterly, Moisture, Trough. All add 3-month Nino change, province flags and the trailing 12-year class frequencies (0.35 site + 0.45 province + 0.2 prior of 1981-2010).
Exact fitted weights, means and SDs (fit through 2024, C=.02): `results/three_class_weights.json`. Thresholds for all 72 site-months: `results/thresholds_era5_1981_2010.csv` (below if x < low, above if x > high, ties near).
Code: `experiment.py`. Result: 35.4% on 2001-2020.

## 5. Province by month
### 5.1 Predictors (detrended correlation of province rain, 1981-2020, n=40)
`lag2` is usable at issue time. `same month` is NOT usable; it shows mechanism only. |r| above about 0.31 is nominally p<0.05, but hundreds of tests were made, so weak lag values are mostly consistent with chance. Soil and moisture in the same month are partly a result of the rain.

|province|month|lag2 top 3|same month top 3|low count r|WD count r|
|---|---|---|---|---|---|
|Sindh|Jun|Arabian +0.31; Siberia +0.30; amo +0.28|Moisture +0.56; Soil +0.41; qbo -0.34|0.25|0.14|
|Sindh|Jul|Mascarene +0.25; Moisture -0.25; pdo +0.18|Moisture +0.71; Soil +0.64; Westerly -0.54|0.75|0.13|
|Sindh|Aug|JetLat +0.34; Red +0.26; HeatContent +0.26|Moisture +0.73; Soil +0.64; Westerly -0.35|0.76|0.05|
|Sindh|Sep|dmi +0.34; Easterly +0.32; Mascarene -0.26|Soil +0.74; Moisture +0.62; pdo -0.43|0.72|0.12|
|Punjab|Jun|IO -0.30; HeatContent -0.26; Westerly -0.26|Moisture +0.64; Westerly -0.48; JetLat +0.41|0.53|-0.17|
|Punjab|Jul|pdo +0.40; ao -0.30; Med +0.22|Westerly -0.73; Moisture +0.69; Soil +0.64|0.48|-0.09|
|Punjab|Aug|HeatContent +0.48; qbo +0.21; Mascarene +0.20|Moisture +0.58; Soil +0.56; Westerly -0.53|0.38|-0.33|
|Punjab|Sep|Snow -0.31; qbo -0.30; Easterly +0.26|Soil +0.51; Moisture +0.43; Iran -0.35|0.37|-0.15|
|KP|Jun|HeatContent -0.34; Siberia +0.28; amo +0.22|Moisture +0.48; HeatContent -0.41; Soil +0.35|nan|-0.19|
|KP|Jul|amo +0.29; pdo +0.29; ao -0.29|Westerly -0.57; Moisture +0.52; Soil +0.51|0.25|-0.35|
|KP|Aug|nao +0.36; ao +0.35; HeatContent +0.32|Soil +0.62; Moisture +0.59; Westerly -0.50|0.26|-0.36|
|KP|Sep|Snow -0.35; qbo -0.33; Tibet -0.27|Iran -0.47; Soil +0.36; qbo -0.35|0.1|-0.12|
|Balochistan|Jun|Siberia +0.32; BaySST -0.25; Gulf -0.24|Moisture +0.67; Soil +0.28; Easterly +0.26|0.74|-0.12|
|Balochistan|Jul|Moisture -0.31; Mascarene +0.31; BaySST -0.27|Moisture +0.72; Soil +0.59; Westerly -0.50|0.62|-0.2|
|Balochistan|Aug|HeatContent +0.39; nao +0.33; ao +0.26|Moisture +0.67; Soil +0.63; Siberia -0.46|0.62|0.03|
|Balochistan|Sep|Trough -0.30; Soil -0.30; HeatLow -0.29|Moisture +0.63; pdo -0.44; Soil +0.44|0.45|0.11|

- **Sindh Jul-Sep:** follows same-month lows (r 0.72-0.76), moisture and soil. September has a weak lagged IOD link (+0.34).
- **Punjab:** July follows the same-month westerly index (-0.73). Lagged links are weak except HeatContent in August (+0.48); unconfirmed.
- **KP:** weakest link with monsoon lows; westerly and circulation control it. Hardest province for satellites and terrain.
- **Balochistan:** same-month moisture (0.63-0.72) and lows. High class scores partly reflect many dry or zero months (September climatology 63%).

### 5.2 Skill and reference agreement
|province|month|climatology % 01-20|three-class % 01-20|2.9 dev|2.9 replay|CHIRPS=ERA5|GPCP=ERA5|
|---|---|---|---|---|---|---|---|
|Sindh|Jun|30.0|28.7|9/16|5/8|13/24|12/24|
|Sindh|Jul|32.5|36.2|6/16|3/8|18/24|17/24|
|Sindh|Aug|26.2|28.7|15/16|5/8|21/24|19/24|
|Sindh|Sep|35.0|37.5|7/16|5/8|17/24|17/24|
|Punjab|Jun|32.5|25.0|6/16|4/8|12/24|8/24|
|Punjab|Jul|48.8|23.8|4/16|3/8|8/24|7/24|
|Punjab|Aug|37.5|20.0|9/16|5/8|15/24|13/24|
|Punjab|Sep|22.5|32.5|4/16|3/8|9/24|10/24|
|KP|Jun|42.0|26.0|8/20|7/10|13/30|16/30|
|KP|Jul|51.0|19.0|7/20|3/10|16/30|13/30|
|KP|Aug|40.0|36.0|19/20|4/10|16/30|24/30|
|KP|Sep|35.0|30.0|10/20|4/10|13/30|15/30|
|Balochistan|Jun|52.0|52.0|9/20|5/10|15/30|13/30|
|Balochistan|Jul|42.0|55.0|9/20|6/10|14/30|19/30|
|Balochistan|Aug|38.0|42.0|15/20|7/10|25/30|23/30|
|Balochistan|Sep|63.0|64.0|12/20|5/10|16/30|13/30|

Do not pick a different model per cell from this table: 16 choices on 8 to 40 cases each is overfitting.

## 6. Physical drivers
| Driver | Status here | Judgement for one-month lead |
|---|---|---|
| ENSO, IOD | tested (lagged) | Real but modest; best chance in strong events. |
| Arabian Sea, Bay of Bengal SST | tested | No demonstrated gain. |
| Monsoon trough, jets, westerlies | tested (lagged monthly) | Strong in the same month, little memory two months earlier. Use model forecasts of them. |
| Moisture transport | index tested; member flux not tested | Test in TMD3. |
| Soil moisture, snow | tested (lagged) | No demonstrated gain. |
| MJO | not backtested (packet holds only 60 days) | Source of predictability at a few weeks; limited for a whole month 1-8 weeks ahead. |
| WD, upper-air cyclonic circulation | WD counts correlated only | Daily synoptic features; only their model-forecast frequency could be tried. |
| Ensemble members and spread | not tested (no network) | Most promising untested source. |

Literature (check originals): 
- Ismail et al. 2020, Int. J. Climatol. 40:5556, doi:10.1002/joc.6535: SEAS5/NMME skill over Pakistan's core monsoon region is limited; signal small against noise; multi-model gave little benefit.
- Dunstone et al. 2023, Nat. Commun., doi:10.1038/s41467-023-42377-1: even the widely predicted extreme 2022 summer had an upper-tercile probability of 67.5% in one system.
- Ashfaq et al. 2023, npj Clim. Atmos. Sci., doi:10.1038/s41612-023-00462-8: ocean and circulation factors explain over 70% of monthly variability in the 21st century. These are concurrent relations, not forecasts.
- Xie et al. 2024, npj Clim. Atmos. Sci.: tropical intraseasonal oscillations were key to predicting August 2022 at subseasonal range.

## 7. The 58 recent cases all three versions missed
Observed: 6 below, 27 near, 25 above. Months: Jun 8, Jul 18, Aug 14, Sep 18. Provinces: Sindh 13, Punjab 12, KP 19, Balochistan 14. Types: 27 near observed, 17 dry/wet reversals by at least one version, 14 extremes called near.
Flags overlap and are diagnostics, not proven causes: one day decides the class 32; within 10% of band width or 1 mm of a cut 24; neighbour cell differs 23; both other products disagree 18; one disagrees 16; guidance pointed the opposite way 13. Only 6 have no data-ambiguity flag; 24 have all three products agreeing.
No case was removed or relabelled. What would help: near-normal errors need sharper, calibrated probabilities (narrow classes may stay unresolvable); reversals need better circulation forecasts and member spread.

|target|place|obs|27/28/29|mm|low|high|wettest day|type|flags|
|---|---|---|---|---|---|---|---|---|---|
|2025-06|Faisalabad|Near|A/A/A|32.9|24.2|42.63|28.0|near-observed|2/2 other products disagree with ERA5; one day decides category; neighbour cell differs|
|2025-06|Multan|Below|A/A/A|6.7|12.43|28.97|4.6|reversal|2/2 other products disagree with ERA5; forecast guidance pointed opposite|
|2025-06|Chitral|Near|B/A/A|56.2|45.2|69.3|22.6|near-observed|2/2 other products disagree with ERA5; one day decides category|
|2025-07|Shadi Palli|Near|A/A/A|17.6|12.77|77.6|9.4|near-observed|within 10% of band width (or 1 mm) of a cut; one day decides category|
|2025-07|Karachi|Near|A/A/A|17.4|7.53|64.6|8.7|near-observed|2/2 other products disagree with ERA5|
|2025-07|Hyderabad|Below|A/A/A|7.8|12.3|63.03|3.2|reversal|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; neighbour cell differs|
|2025-07|Rawalpindi|Above|N/N/N|266.8|133.9|238.0|44.7|extreme-called-near|one day decides category; neighbour cell differs|
|2025-07|Faisalabad|Above|N/B/N|216.3|107.57|164.8|121.6|reversal|one day decides category|
|2025-07|Multan|Near|B/B/B|51.8|51.07|88.13|19.5|near-observed|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs|
|2025-07|Swat|Above|N/N/N|488.5|161.17|278.07|187.2|extreme-called-near|none of these flags|
|2025-07|Chitral|Near|B/B/B|61.6|32.87|64.57|6.8|near-observed|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; neighbour cell differs|
|2025-07|Abbottabad|Above|N/N/N|388.0|165.5|276.9|64.0|extreme-called-near|none of these flags|
|2025-07|Quetta|Near|A/A/A|19.5|13.67|32.13|4.2|near-observed|1/2 other products disagree with ERA5|
|2025-07|Khuzdar|Below|A/A/A|18.3|18.7|36.57|2.7|reversal|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut|
|2025-08|Shadi Palli|Near|A/B/A|50.1|6.9|69.53|18.3|near-observed|1/2 other products disagree with ERA5|
|2025-08|Sukkur|Near|A/B/A|46.6|4.8|56.6|18.5|near-observed|neighbour cell differs|
|2025-08|Rawalpindi|Near|A/B/A|156.7|131.83|206.07|33.5|near-observed|2/2 other products disagree with ERA5; one day decides category|
|2025-08|Lahore|Above|N/B/N|331.2|101.13|160.47|91.0|reversal|none of these flags|
|2025-08|Faisalabad|Near|B/B/B|98.3|86.23|123.8|24.0|near-observed|2/2 other products disagree with ERA5; one day decides category|
|2025-08|Peshawar|Above|B/B/B|231.2|146.7|190.7|67.0|reversal|one day decides category; neighbour cell differs|
|2025-08|Swat|Above|N/B/N|330.6|142.43|243.03|74.8|reversal|none of these flags|
|2025-08|Chitral|Above|B/B/B|62.4|40.3|61.93|20.7|reversal|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category; forecast guidance pointed opposite|
|2025-08|Abbottabad|Above|N/N/N|267.9|148.77|236.33|57.2|extreme-called-near|one day decides category|
|2025-08|Quetta|Near|A/B/A|13.5|7.47|27.57|10.5|near-observed|1/2 other products disagree with ERA5; one day decides category; neighbour cell differs|
|2025-08|Gwadar|Above|N/N/N|1.2|0.0|0.2|1.1|extreme-called-near|within 10% of band width (or 1 mm) of a cut; one day decides category; forecast guidance pointed opposite|
|2025-09|Rawalpindi|Below|A/A/A|27.4|43.5|62.83|9.5|reversal|1/2 other products disagree with ERA5|
|2025-09|Lahore|Above|N/N/N|69.8|37.27|60.53|25.9|extreme-called-near|one day decides category; neighbour cell differs|
|2025-09|Faisalabad|Below|A/A/A|29.6|30.57|59.2|15.9|reversal|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; neighbour cell differs|
|2025-09|Multan|Above|N/N/N|44.8|11.23|27.8|25.5|extreme-called-near|one day decides category|
|2025-09|Chitral|Near|B/B/B|53.6|38.9|81.37|21.4|near-observed|one day decides category; neighbour cell differs|
|2025-09|D. I. Khan|Near|B/B/B|48.7|38.2|69.67|12.5|near-observed|2/2 other products disagree with ERA5; one day decides category; neighbour cell differs|
|2025-09|Quetta|Near|A/A/A|1.8|1.03|3.2|1.0|near-observed|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs|
|2025-09|Panjgur|Above|N/N/N|0.5|0.0|0.03|0.5|extreme-called-near|within 10% of band width (or 1 mm) of a cut; one day decides category|
|2025-09|Gwadar|Above|N/N/N|0.6|0.0|0.0|0.3|extreme-called-near|within 10% of band width (or 1 mm) of a cut|
|2025-09|Khuzdar|Above|N/N/N|19.8|3.33|10.07|17.2|extreme-called-near|1/2 other products disagree with ERA5; one day decides category|
|2026-06|Shadi Palli|Below|A/N/A|0.0|0.1|3.27|0.0|reversal|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut|
|2026-06|Hyderabad|Near|A/B/A|0.6|0.17|1.53|0.6|near-observed|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category|
|2026-06|Peshawar|Near|B/B/B|18.4|14.23|34.3|7.0|near-observed|one day decides category; neighbour cell differs|
|2026-06|Panjgur|Above|N/N/N|3.5|0.0|1.17|1.0|extreme-called-near|1/2 other products disagree with ERA5; neighbour cell differs; forecast guidance pointed opposite|
|2026-06|Gwadar|Above|N/N/N|0.7|0.0|0.0|0.4|extreme-called-near|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; forecast guidance pointed opposite|
|2026-07|Shadi Palli|Near|B/B/B|15.5|12.77|77.6|5.5|near-observed|within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs|
|2026-07|Karachi|Near|B/B/B|11.4|7.53|64.6|2.2|near-observed|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut|
|2026-07|Peshawar|Near|B/B/B|118.9|106.23|196.93|44.1|near-observed|2/2 other products disagree with ERA5; one day decides category; neighbour cell differs|
|2026-07|Swat|Above|N/B/B|363.4|161.17|278.07|80.0|reversal|forecast guidance pointed opposite|
|2026-07|Chitral|Above|B/B/B|74.9|32.87|64.57|8.3|reversal|2/2 other products disagree with ERA5; forecast guidance pointed opposite|
|2026-07|Panjgur|Near|B/B/B|0.6|0.47|2.2|0.3|near-observed|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs|
|2026-07|Gwadar|Above|N/N/N|0.1|0.0|0.0|0.1|extreme-called-near|2/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs; forecast guidance pointed opposite|
|2026-08|Shadi Palli|Near|B/B/B|8.7|6.9|69.53|6.8|near-observed|within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs|
|2026-08|Chitral|Near|B/B/B|49.3|40.3|61.93|8.6|near-observed|1/2 other products disagree with ERA5|
|2026-08|Panjgur|Near|B/B/B|0.9|0.1|1.37|0.9|near-observed|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs|
|2026-09|Shadi Palli|Near|B/B/B|1.9|0.5|14.9|0.9|near-observed|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut|
|2026-09|Karachi|Above|B/B/B|5.5|0.5|3.1|1.3|reversal|forecast guidance pointed opposite|
|2026-09|Hyderabad|Near|B/B/B|1.3|0.2|8.67|0.8|near-observed|2/2 other products disagree with ERA5|
|2026-09|Peshawar|Above|B/B/B|72.1|43.9|69.97|22.3|reversal|within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs; forecast guidance pointed opposite|
|2026-09|Swat|Above|N/B/B|79.2|48.53|77.8|22.4|reversal|within 10% of band width (or 1 mm) of a cut; one day decides category; forecast guidance pointed opposite|
|2026-09|Chitral|Near|B/B/B|48.3|38.9|81.37|9.1|near-observed|1/2 other products disagree with ERA5|
|2026-09|Abbottabad|Above|N/B/B|91.8|60.63|82.43|19.7|reversal|one day decides category; forecast guidance pointed opposite|
|2026-09|Gwadar|Above|N/N/N|0.3|0.0|0.0|0.3|extreme-called-near|1/2 other products disagree with ERA5; within 10% of band width (or 1 mm) of a cut; one day decides category; neighbour cell differs; forecast guidance pointed opposite|

## 8. Next experiment: TMD3 (member-based, three algorithms)
**Untested on real data. Weights do not exist until you fit them.** `next/forecast3.py --selftest` passes on synthetic data, including a check that altering later labels leaves earlier forecasts unchanged.

Data: C3S `seasonal-monthly-single-levels` and `seasonal-monthly-pressure-levels` (1 degree; hindcasts 1993-2016, forecasts 2017 onward)
- https://cds.climate.copernicus.eu/datasets/seasonal-original-single-levels (daily companion set)
- https://confluence.ecmwf.int/spaces/CKB/pages/77213502 (system codes), .../104239050 (release dates: ECMWF 6th, others 10th)
- NMME members: https://iridl.ldeo.columbia.edu/SOURCES/.Models/.NMME/overview.html (IRI is migrating; see https://iri.columbia.edu/resources/data-library/sunset/)
- CHIRPS v3 https://www.chc.ucsb.edu/data/chirps3 ; GPCP https://psl.noaa.gov/data/gridded/data.gpcp.html
- ERA5 labels: keep the frozen Open-Meteo values.

Issue: after the 10th of month M-1, target month M (`leadtime_month=2`), so actual lead is about 3 weeks to the first day of the month. Log the real issue date. ECMWF planned SEAS6 for late 2026 with SEAS5 ending January 2027: check which system and hindcast you are getting, and never mix their climatologies.

Missing data: a system with under 10 earlier years is skipped for that case; a missing flux is 0 (neutral); if no system exists, output climatology and count the case. Aggregation: monthly totals, bilinear to each site, equal weight per system.

Features (model quantiles q1, q2 from earlier years of the same system, site, month):

    fb = (count(member < q1)+0.5)/(n+1.5);  fa = (count(member > q2)+0.5)/(n+1.5)
    z  = (ensemble_mean - mu)/sd;  s = member_sd/sd;  mf = standardized 925-700 hPa moisture flux
    Below: [1, logit(fb), -z, -mf, s]
    Near : [1, |z|, |mf|, s, max(1-fb-fa,0)]
    Above: [1, logit(fa), z, mf, s]
    p_k = sigmoid(logit(prior_site_month_k) + w_k . x_k), then normalise
    loss = sum log-loss + (lambda/2) * sum(w[1:]^2), lambda in {1,4,16,64} by inner walk-forward Brier

Steps: `download_c3s.py` -> `extract_members.py` -> `forecast3.py`. The first two are unrun; verify names and units on one file first. `obs.csv` needs all years from 1993 with the frozen cuts.

**Acceptance (freeze before looking):**
1. Against climatology and TMD 2.7 on identical cases, the year-block bootstrap 95% interval of the Brier improvement excludes zero over all scorable walk-forward years.
2. Exact hits are not lower than 2.7.
3. Then lock code and weights with a third-party timestamp and score 2027 and 2028 in full (72 cases each), with CHIRPS and GPCP reported separately.
4. Your existing gate (65/72) stays. I expect TMD3 will not meet it.

Also report ranked probability score, since the classes are ordered. First possible lock date: before the May 2027 data release, for June 2027.

## 9. How could accuracy reach 90%?
For this target (point, one month, three classes, every case) I cannot give a defensible mechanism. More indices, deeper networks or blending do not create missing information; the leakage test shows even actual same-month indices were not enough. A 90% figure could be manufactured by changing the task (shorter lead, two classes, regional targets, only confident cases), all of which you ruled out, and regional targets alone are not shown to reach it either. A useful product goal is calibrated probabilities that beat climatology, stated with their uncertainty.

## 10. Files
`diagnose.py`, `experiment.py`, `oracle_ceiling.py` (leakage diagnostic, never ship), `province_month.py`, `extra_metrics.py`, `results/` (including per-case walk-forward predictions), `next/`. Run order: diagnose, experiment, then the others, each with the extracted handoff folder as argument. Needs numpy and scikit-learn (and scipy, pandas for `next/`).

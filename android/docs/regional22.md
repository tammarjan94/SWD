# TMD 2.2 verification

25 December 2026 • pk.tmd.weather • Android version code 4 • updates TMD 2.1 code 3

## Regional results

Eight [model replays](regional22.txt) compare identical fields and times across both versions. They cover six weather events, including three views of the same system. This is a development and regression set. A pass checks the expected classification and software behaviour. It does not establish general forecast skill.

### Western disturbances

The 25 December 2026 owner screenshot was reproduced for 17:00 Pakistan time, 12:00 UTC. The 2.1 wide map labelled a bend on the southern side as a separate UAC. With the same forecast fields, 2.2 selects the supported height minimum over Afghanistan and labels the larger system WD. The lower-latitude 500 hPa UAC marker is absent. The two 2.2 wide estimates are approximately 31 km apart. This is model agreement, not a measured position error.

| Input and view | 2.1 opening selection | 2.2 after local check |
| --- | --- | --- |
| GFS wide, 25 Dec 2026 | UAC, 30.98°N 67.82°E | WD, 35.40°N 64.16°E |
| ECMWF wide, 25 Dec 2026 | UAC, 31.14°N 67.95°E | WD, 35.61°N 64.38°E |
| GFS closer, 25 Dec 2026 | UAC, 35.37°N 57.95°E | WD, 35.56°N 64.19°E |
| GFS wide, 29 Feb 2024 at 12 UTC | WD, 34.51°N 54.97°E | WD, 38.49°N 54.12°E |

The February case checks an additional western disturbance over the region. Official reports describe the broader system. Neither WD comparison has an independent exact centre for calculating a location error. Coordinates here are reported for reproducibility. The app rounds to tenths of a degree.

### Tropical surface lows

Approximate distances from a corresponding agency analysis, measured in kilometres. The three model columns compare the older marker, the first 2.2 fit before a local request, and the final 2.2 estimate with local samples. These tests exclude the agency pin override so it cannot artificially reduce the model error to zero.

| Storm and UTC analysis | Agency position | 2.1 | 2.2 regional | 2.2 after local check |
| --- | --- | ---: | ---: | ---: |
| Biparjoy, 14 Jun 2023 12 UTC | IMD 22.0°N 66.7°E | 46 | 16 | 33 |
| Remal, 26 May 2024 03 UTC | IMD 19.8°N 89.3°E | 66 | 74 | 66 |
| Zita, 25 Dec 2026 06 UTC | JTWC 15.3°S 148.9°W | 18 | 22 | 18 |
| Dana, 24 Oct 2024 12 UTC | IMD 19.8°N 87.5°E | 77 | 67 | 77 |

The first local fit increased the offsets for Remal and Zita to 88 km and 74 km. This motivated the diffuse-core check. When several neighbouring pressure values are almost tied, the update retains the wider pressure-weighted estimate and labels the uncertainty. In the later Dana check this also retained the older value, even though the initial fit was closer. The method cannot tell which estimate is nearer to an unknown true position. If the local request fails, the regional result can be worse than 2.1. The sample is too small for an accuracy claim.

See [method and limits](systems.md), [sources and dates](sources.md) and [controlled checks](systems.txt). Time-matched archive fields can contain different forecast cycles. These are not blind forecasts or local rain outcomes.


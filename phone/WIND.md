# SWD Wind 1.3 in Earth

Use the Earth tab in the existing seven-tab app. Search a city using the SWD Wind button. Tap a point for a reading and tap the reading to change units. The date picker uses device time or UTC as indicated. Switch time zones in More.

## Android and web

The Android build opens WindActivity, an independent viewer for [Earth Nullschool](https://earth.nullschool.net/), © Nullschool Technologies Inc. The live globe and original animations need internet access. Android Back closes a panel or point first, then returns to SWD. The isolated viewer receives no native message port, file access, or location permission. It uses the packaged wind.js and wind-atlas.json.

The [Earth web tab](https://tammarjan94.github.io/SWD/#earth) and the existing SWD 3.0.0 installer use the same control deck, city atlas and analysis functions. SWD draws its own particles on an orthographic globe. Other Earth map modes open in a browser. The original signed installer stays unchanged. Its web update cannot add native Android activities.

Web wind fields come from the [NOAA Global Forecast System](https://registry.opendata.aws/noaa-gfs-bdp-pds/) at half-degree resolution. The Pages job tries to include five three-hour steps around publication. Temperature fields are in kelvin for analysis and Celsius on the map. Pressure is in hPa. The data folder stays separate from offline application updates.

If no matching snapshot is available the browser can request the exact time and product from Earth. The installed 3.0.0 viewer restricts network providers. An approximate fallback uses a grid of 25 visible sample coordinates sent to [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The ≈ symbol indicates a regional estimate. Regional samples never enter the global diagnostics. Historical, satellite and verification coverage varies by time, provider and browser. During a gap a missing field stays unavailable.

The offline atlas contains filtered, ranked [GeoNames](https://www.geonames.org/) cities15000 and PK extracts under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and simplified public-domain [Natural Earth](https://www.naturalearthdata.com/) lines. Contains modified Copernicus Climate Change Service information from [ERA5](https://doi.org/10.24381/cds.adbb2d47). Neither the European Commission nor ECMWF is responsible for use of this information.

## Android preview

After the normal build steps in [README](README.md), run `bash phone/preview.sh`. It generates an integrated SWD preview with its own package name and disposable certificate. This lets the preview coexist with signed SWD 3.0.0. A future release upgrade for the production app requires its existing signing identity and a higher version code.

## Smart Analysis in SWD Wind 1.3

Choose a date and wind height in Air mode. Press **Analysis** to mark the selected level. Press **Satellite** to add imagery. Press **Smart** to study a location or weather system. Tap the time to change it. The dock can display local time, while reports use UTC throughout. Pakistan Standard Time is UTC plus five hours.

## A first example

1. Select 8 August 2022 at 13:00 UTC, or 18:00 on a phone set to Pakistan time. Choose 700 hPa.
2. Tap **Analysis** and look west of Mumbai. Tap a circled L? and select **Track this centre**. If matches are available, choose **Show track on map**. Switch to Surface to check mean sea-level pressure independently.
3. Search for Karachi. Open **Smart**, tap the city and read the low and middle level humidity. Use **Wind profile** for other levels. Use **Verify** to compare individual reports for the same period.
4. Open **Satellite → Cloud + Rain**, then choose **3h** to see the preceding hours. Close replay with the cross. Use **Smart → Wind only** to clear active overlays.

A symbol with a question mark comes from a wind pattern. A closed circulation at 700 hPa can exist without a surface low. Treat the results as experimental model interpretation. For decisions involving safety, consult the official weather service and warnings.

## Tools

**Beginner and Expert.** The mode is remembered on the device when web storage is enabled. Both use the same calculations. Beginner explains results in Roman Urdu. Expert adds the underlying readings. A dash or grey shading indicates insufficient data.

**City impact.** The app uses the selected point, initially Karachi on the home view. The point and nearest model cell can fall on different sides of a coastline. The report describes wind, moisture, and whether the regional environment favours rain. It requests two three-hour precipitation fields ending three and six hours later. On historical dates these are later archive steps. They cannot reconstruct the forecast issued at the selected time. The observation comparison never uses those later amounts.

**Moisture.** Blue marks relative humidity of at least 70%, brown at most 35%. Purple takes priority where RH is at least 65%, estimated specific humidity is at least 1 g/kg and horizontal moisture flux convergence reaches 0.42 g/kg/h. This estimate uses temperature, humidity, wind, spherical finite differences and the selected pressure. Surface pressure is approximated using terrain and sea-level pressure. Coastal and mountain grid cells can be misleading. A streamline traced upstream uses a single moment in the wind field. It suggests the direction air is coming from. It cannot prove where the water evaporated or where a parcel travelled earlier.

**Rain potential.** Green, yellow and red correspond to favourable, moderate and weak support. Grey means missing inputs. This is a screening rule for the full atmospheric column, so changing only the displayed wind height need not change the rain map. Low-level humidity and divergence normally use 850 hPa. Near high terrain the app uses surface fields where possible. Humidity at 700 hPa, total precipitable water (PWAT), convective available potential energy (CAPE) and optional divergence at 250 hPa add evidence.

| Component | One point | Two points |
| --- | ---: | ---: |
| Low-level RH | ≥60% | ≥75% |
| 700 hPa RH | ≥50% | ≥70% |
| PWAT | ≥24 mm | ≥40 mm |
| CAPE | ≥350 J/kg | ≥1000 J/kg |
| Low-level divergence in 10⁻⁵ s⁻¹ | <−0.65 | ≤−1.4 |
| 250 hPa divergence in 10⁻⁵ s⁻¹ | ≥0.8 | — |

Each component contributes only its highest eligible value. A favourable cell needs seven points, low-level RH of at least 65%, 700 hPa RH of at least 50%, and either low-level convergence or sufficient CAPE to score. A moderate cell needs four points plus low-level RH of at least 55% or 700 hPa RH of at least 60%. Remaining valid cells are in the weak class. The score has no calibrated probability or validated accuracy. Actual rainfall can differ.

**Wind profile.** Compare surface wind with 850, 700, 500 and 250 hPa at one location. Other selected heights are included when available. A centre within 350 km of the reference centre at another level is a candidate vertical match. Winds and RH are measured at the chosen point, which can be far from that centre. The expert report includes relative vorticity and divergence in 10⁻⁵ s⁻¹, vector shear between 850 and 250 hPa, and available geopotential heights. Terrain masking is approximate. Additional point heights use a separate Open-Meteo GFS grid and may be unavailable.

**Weather systems.** The scan checks model fields around the selected point. It looks for a possible monsoon low, monsoon trough, western disturbance, heat low, Arabian Sea moisture flow, dry air intrusion, cyclonic circulation or jet stream. Seasonal, geographic, flow and humidity checks depend on the candidate type. Tap a result to go to the associated level and coordinates. Results only appear when the relevant rules are satisfied. The regional rules favour South Asia.

**System track.** Start from a low or high symbol to specify the centre. Otherwise the app first looks for a nearby low, then a high. It searches backwards at six-hour intervals for up to 24 hours. Only centres of the same kind and diagnostic type can match. The search rejects large jumps, changes of more than 18 hPa or 22 m/s, and close ties. A gap stops the track. Pressure trends describe a change in central pressure. Aloft the trend uses circulation speed. A possible six-hour extension uses recent displacement and is hidden if movement is too small or inconsistent. This extrapolation can fail when a system stalls, turns, merges or dissipates.

**Verify.** Compare the same-time model environment, satellite estimate, and nearby airport report. A half-hour NASA IMERG colour bin provides a lower bound for the precipitation rate. Transparent pixels can indicate missing coverage. The app also checks for rain pixels within 25 km. It looks for an airport observation within 90 km and 45 minutes and shows the time, distance and station code. A NOAA daily or partial-day total refers to a longer period. Read each separately. A station may be dry while rain is falling elsewhere in the satellite cell. Up to 180 distinct station reports and the concurrent potential at the station grid cell are stored locally. **Clear saved comparisons** clears that history. The sample depends on the locations and dates you check.

**Satellite replay.** Choose a satellite layer and then a duration. With overlays off, a replay selects both cloud and rain. Short loops normally sample every hour. Longer loops and older archives use three-hour steps. The player uses Earth's own timeline, waits for the wind clock and matching imagery, and flags incomplete or skipped frames. Pause to inspect an image. Closing the loop restores the starting time. The latest imagery can be delayed. Future model times have no satellite replay.

## Data, network and attribution

Earth's original map is online. SWD performs its additional calculations in the WebView. A regional scan or replay may use substantial mobile data. Some dates lack particular fields or observations. Requests depend on providers' availability, web access rules and terms. See [README](README.md) for the base map and imagery sources.

- NOAA GFS products from the Earth data service supply weather fields. The extra Expert profile can request GFS heights from [Open-Meteo](https://open-meteo.com/en/docs/historical-forecast-api), attributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It sends the selected coordinates rounded to 0.1° and the requested day. Different retrievals may reflect different model cycles.
- Station reference data are condensed from the NOAA NCEI [ISD history](https://www.ncei.noaa.gov/pub/data/noaa/isd-history.csv) and [monthly inventory](https://www.ncei.noaa.gov/pub/data/noaa/isd-inventory.csv). Coverage of 15 or more records a month helps rank airports for 2020–2025. Coverage afterwards depends on available reports.
- **Verify** requests imagery around the point, station identifiers and dates. Airport METAR reports come from the [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/request/download.phtml). Daily precipitation comes from [NOAA GSOD](https://www.ncei.noaa.gov/data/global-summary-of-the-day/doc/readme.txt). Satellite colour estimates use the [NASA GIBS IMERG palette](https://gibs.earthdata.nasa.gov/colormaps/v1.3/GPM_Precipitation_Rate.xml).
- The app requests internet access only. Map URLs, view bounds, selected points, times and ordinary web request metadata can reach providers. No GPS access is requested. Preferences and station comparisons use WebView storage on the Earth origin. Clearing the app's data clears that storage.

The bundled reference atlas is included in the source. For optional updates, put the three downloaded files isd-history.csv, isd-inventory.csv and GPM_Precipitation_Rate.xml alongside geography/update_reference.py and run that script with Python 3. It preserves city, boundary and terrain records. Run both Node tests in the README before rebuilding.

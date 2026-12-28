# Weather systems in TMD 2.2 and 2.3

Weather systems uses model data independently of the TJ Rain 5.6 rain forecast and the short-range Storm Tracker. It does not train, tune, overwrite or supply data to either component.

## Reading the map

Tap a system label or its anchor. A small solid dot marks the estimated position. A hollow dashed circle marks a point along an open trough. A larger dashed halo around a pressure low means the pressure minimum is diffuse. The leader line lets a label move out of the way without shifting its anchor. The selected location has a separate white and green pin.

Choose **Compare ECMWF** to see model differences. A dotted path represents the other model when both have a compatible feature and the match is unambiguous. The model paths and the effects list describe possible weather. They do not establish a landfall location, arrival time, cause of precipitation or rainfall at a specific home.

## Classification

| Label | Evidence |
| --- | --- |
| WD | A coherent upper wave with cyclonic rotation at 300 and 400 hPa, support at 500 hPa, nearby upper westerlies and a persistent path through the South Asian sector. Both a moving trough and a slow cut-off low can qualify. |
| T | An upper trough that does not meet the WD track criteria. The axis estimate needs a bend in the height field at two or more levels. |
| UAC | A closed upper-air cyclonic circulation. Winds must turn around the candidate, with the cyclonic sign for its hemisphere. An upper-air height minimum must support the location. A co-located circulation is grouped with the deeper closed system. |
| L | A sea level pressure minimum with surrounding pressure contrast and cyclonic flow at 850 hPa. The model can locate a pressure low without establishing its official category. |
| IMD or JTWC | The issuing agency supplies positions and wind or category where available. The app keeps agency tracks separate and never moves these points to a model minimum. |

TMD samples nominally 17 × 13 locations per region. The valid times include up to 12 earlier hours of model fields for motion context and 13 displayed positions through +72 hours. Hourly timestamps, units, returned grid coordinates and surface pressure are checked. The app excludes pressure levels below or very close to terrain, and suppresses unsupported near-equator rotation. Missing neighbours or a gap in time can shorten or remove a track. Height data are required for the upper-air analysis.

WD tracks require at least four consecutive positions, a mean latitude of 23°N or above and a point in 20–45°N, 50–85°E. Westerlies on the equatorward side must persist in at least 55% of the steps. Most qualifying systems move at least 160 km east overall. A deep closed low can stall when both the circulation and westerly support persist. The classifier screens for a regional weather pattern. It does not prove the system's origin.

Rotation is calculated from signed tangential winds and sampling radii. The app reports the 300–400 hPa model estimate for a WD. Weak means less than 2.5, moderate means 2.5 to below 6, and strong means at least 6 in units of 10⁻⁵ per second. These are display bands specific to TMD. They are sensitive to the grid scale and do not describe local rain, surface gusts or official severity. The future trend is calculated separately.

## Centre estimates and their limits

1. The regional scan checks surrounding pressure or geopotential heights. For a closed system it fits a local quadratic around a minimum using the returned model coordinates. A circulation check rejects a straight airflow or a simple bend masquerading as a closed low. A supported closed WD favours a 500 hPa reference, with 400 and 300 hPa as alternatives. The reference level can change over the lifetime of a system.
2. The app requests a smaller 7 × 7 grid around the selected closed feature. The nominal sample interval changes from 340 to 90 km in Wide and from 145 to 45 km in Closer. Tap **Refine position** when available on another step. A patch can support other times on the same track when there is a unique supported centre at the same level. A pressure surface and a neighbouring wind loop must agree. A flat rounded height minimum can use a wider ring on the same patch.
3. If the closest competing pressure sample is less than 1 hPa higher, the pressure core is treated as diffuse. In this case TMD uses the pressure-weighted regional estimate from 2.1 when consistent with the fit. It withholds a precise movement reading for that step. This threshold was chosen during development and requires further independent evaluation.
4. A failed local request retains the regional estimate with an explicit status. Missing fields, ambiguous centres, mismatched pressure levels, large displacements and invalid timestamps cannot create a new local fix. Positions over the poles, near boundaries or over complex terrain can remain unresolved. A smaller grid interval gives more model detail without guaranteeing a smaller position error.

## Tropical bulletins and effects

The initial agency fix must be no more than 15 hours old on retrieval. At the base hour the app shows the time of the advisory analysis. Later slider positions match a dated bulletin point within three hours. The app creates no extra agency positions between fixes. If one model surface low is within 240 km and 30 minutes of a matching bulletin point, the agency marker takes precedence with the model separation in the detail card. The directional, temporal and distance screens are approximate. Feed availability varies. The PMD link opens an external page.

Up to 48 places are sampled separately from the regional colour grid. Each window covers six hours ending at the displayed time in the selected location's time zone. The list filters for 1 mm of precipitation, 35 km/h peak hourly wind or gusts of 45 km/h in the vicinity of the remaining track. The search includes up to 810 km around low-level features and agency fixes, or 1,050 km around upper troughs. These are display filters. Consult official local warnings for decisions.


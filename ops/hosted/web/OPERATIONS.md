# SWD operational checks

The public URL is https://tmd-rain-pk.workspace-296761.chatgpt.site. Keep the address and public audience unchanged. All dates follow Asia/Karachi.

## Unattended run

1. GET /bulletin-status.json from the public URL without credentials or query parameters. Allow at least 55 seconds. The server alone controls eligibility, forecast values, the source address and archive keys. It checks the official NOAA CPC NMME ensemble mean precipitation anomaly NetCDF from https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/. It guards concurrent checks with a lease and conditional object writes. There is no HTTP upload operation.
2. Check that source is archive, checking is false, lastCheckPKT is today, and notices are empty. If another check is active, wait up to 90 seconds, then read again. If the provider has not issued a grid yet, keep the last available bulletin. Pending early-month data before the sixth is normal. For an outage, retry after the three-hour backoff if possible. Report unresolved failures and missing required inputs. Never report missing fields as zero.
3. GET /bulletin.json. Require HTTP 200, schema 1, an array whose length matches issues, unique identifiers, and no future cutoffs. Every month record has 27 finite values. The lastVerified digest must identify an actual month record. Verify that all earlier issues are still present. If either check fails, report the observed problem. Do not overwrite an archive, change a timestamp, publish a fabricated issue or redeploy during the routine run.
4. On 1 April verify an april issue using only the March grid already archived before the cutoff. On 1 May verify a may issue only when reviewed original R5.3 inputs are available. If either is missing, alert the owner on the day. In December verify a december issue for the next calendar year after reviewed analogue counts arrive. The original 2027 calendar is already bundled. A monthly grid is never a substitute for a named issue.

## Storage and source

The server uses the hosting runtime's private BUCKET binding. Only the server has storage access. Every read of /bulletin.json returns the checked archive or, if storage is unavailable, the original January bootstrap. Reads can refresh the cache in the background. The status route waits for the same bounded refresh. Grids are content-addressed. The single archive index uses conditional writes. The 200-record client limit requires an explicit retention review before it is reached. Retain all previous vintages and the original private research archive.

New reviewed model inputs require an owner release as described in worker/reviewed/README.md. The automatic check cannot approve raw observations, train a model or replace expert review. No new April or May 2027 packet is included. Do not use historical or simulated inputs for publication.

The hosted source derives from tammarjan94/SWD at 085300835d7fc3e9124130966e7c235fc60de9a5. The hosted Worker serves the original web/public/bulletin.json from worker/seed.json until further validated records exist. No static bulletin may shadow that route. The core module is constructed at build time from the unmodified SWD release scripts. To exercise the in-memory hosted tests, run node checks/hosted.mjs with the original December 2026 grid path as the first argument.

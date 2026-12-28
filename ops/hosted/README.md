# Hosted release 3

On 29 December 2026 in Pakistan the existing public address began serving SWD Weather 2.9.7. Use [the original link](https://tmd-rain-pk.workspace-296761.chatgpt.site). The web and Android source still use the same issue format. The signed Android download is the legacy TMD 2.9.6 release.

The deployed client comes from the existing web directory. The web subdirectory here contains only the production additions and overrides. No account binding is included. Run the following at this repository revision, starting from its root.

~~~sh
python ops/hosted/prepare.py ../swd-hosted
node ../swd-hosted/checks/hosted.mjs android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc
node --test qa/collector.cjs
node ops/replay.cjs
node qa/rollover.cjs
~~~

The preparation step checks the SHA-256 of every source file against the release manifest. Use an empty destination outside this checkout. For an owner release, preserve the original site's private .openai/hosting.json, existing project identifier and R2 binding named BUCKET. The server's seed replaces the static public bulletin file. Never copy a static bulletin over the Worker route. Use the normal site release process. Editing GitHub alone does not deploy a code change.

See [operations](web/OPERATIONS.md) and [the release checks](../../evidence/hosted-2026-12-29.log). The live site stores its rolling archive independently. The repository copy is the release snapshot. The original qa/live.cjs compares the complete live file against this snapshot. Once more issues arrive, compare against the same set of archived vintages before expecting byte equality. An additional valid live issue is not evidence of a forecast error.

The shared schedule is active at 07:00 Asia/Karachi. It runs even when the app is closed. It makes a public read of the status endpoint, which refreshes the server-owned cache from the fixed provider, then reads the bulletin. Scheduled checks do not sign a new APK, retrain the frozen model, review raw inputs or make GitHub edits. Stage fresh reviewed inputs through the private source release before 1 May and before subsequent December cycles. An April revision can only use a grid archived during March.

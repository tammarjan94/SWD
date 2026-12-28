# SWD Weather on GitHub Pages

SWD uses the [main branch](https://github.com/tammarjan94/SWD/tree/main) for code and the [swd-data branch](https://github.com/tammarjan94/SWD/tree/swd-data) for the checked rainfall archive. GitHub Actions builds a static website and an installable web app from the same source. The project URL is https://tammarjan94.github.io/SWD/. Confirm that the **publish** job and its public URL check pass before distributing it.

## First publication

1. Review visibility and the [publication scan](https://github.com/tammarjan94/SWD/actions/workflows/review.yml). Making the repository public exposes its previous commits, author email metadata, history, research, logs and archived files. The scan checks specific file and credential patterns. Keep signing material and personal data out of Git.
2. On GitHub Free, use a public repository. On a plan with private Pages support the repository can remain private. In [Settings → Pages](https://github.com/tammarjan94/SWD/settings/pages), set **Build and deployment → Source** to **GitHub Actions**. No separate hosting provider, login for visitors or personal access token is needed.
3. Run [SWD Weather on GitHub Pages](https://github.com/tammarjan94/SWD/actions/workflows/pages.yml) on **main** after enabling Pages. A main push and a change to public visibility also trigger the workflow. The build may run without a deployment while the Pages source is unset. A successful release includes a green **publish** job and an **SWD-LIVE** line with the deployed version.
4. Open the final address and check Today, the Seasonal area picker, QR and WhatsApp. Install SWD from the new address once on each phone. The old browser storage stays on the old domain. Keep the working original site available until the owner completes the cutover.

## What updates

Edit web/shell.html and web/public on main. The workflow adds the scoped manifest, icons, installation controls, share links and service worker. Only the built site directory is uploaded. GitHub hosts the files, forecasts and automation. Live weather, maps and search come directly from the existing weather providers. Missing or delayed sources may cause gaps.

The [SWD Android APK](../phone/README.md) includes a complete starting web release. After building the site, run `python3 phone/pack.py` to produce the Android web update in the same directory. GitHub Pages hosts the versioned installer, small manifest and verified content bundle alongside the site. Both the mobile package and browser app receive the same published changes. A change to native Android code requires a separate signing and release step.

Online reopening gets current code. The installed app checks for a new version when returning from the background and waits when a sheet or input is active. Offline startup uses cached code and regional tables. Fresh weather needs a connection. The **More** tab retains the signed legacy TMD 2.9.6 APK. Updating an existing native package still requires a compatible signed Android build. The Android source now points to the verified Pages bulletin and uses the same QR and WhatsApp address. This changes future builds only.

## Forecast operations

The morning schedule targets 02:00 UTC, 07:00 in Pakistan. Public repositories also retry at 08:17, 14:17 and 20:17 UTC to collect delayed sources and refresh agency products. GitHub may delay jobs. Review Actions if a run is missed. Run the same workflow manually to retry. A push by the archive job updates only swd-data. It never forces a push or rewrites main.

- The daily collector uses the original issue validation, district geometry and R5.3 checks. Every grid has a digest and every dated issue has an immutable record. Old records must still be present before another release can proceed.
- Review bulletin-status.json on the deployed site for the Pakistan check time, latest verified source and outstanding notices. Each monthly record must have 27 finite values. A failed NOAA request preserves saved issues. An optional index or cyclone product may be unavailable independently.
- The 2027 initial calendar and the January update are separate. On 1 April the revision requires an eligible March grid archived before April. The 1 May final requires the reviewed April R5.3 packet. Future December releases need reviewed analogues for the next calendar year. Follow [the input specification](../ops/OPERATIONS.md). Use only release-approved, non-sensitive data in ops/hosted/web/worker/reviewed. The workflow cannot supply the scientific reviews.
- If a run reports a damaged archive or a conflicting issue, stop publication and compare the swd-data history with the last verified issue. Preserve earlier versions. Never insert a simulated grid into the archive.

## Checks

Use Node 24 and run `npm ci --ignore-scripts`, `npm run verify`, `node --test qa/collector.cjs qa/rollover.cjs` and `node ops/replay.cjs`. The browser test uses Python Playwright, Chrome and `bash qa/pages.sh`. Run `node deploy/check-live.mjs` after publishing to check the URL, release, app shell, bulletin, QR and signed download. The workflow uses GitHub's built-in repository token. No keys are required in source.

[GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Scheduling](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [Visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)

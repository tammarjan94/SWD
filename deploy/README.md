# SWD owner hosting

This deployment reuses the existing web client and the hosted SWD 2.9.7 collector. It has no runtime dependency on the former hosting account. Adding this configuration to GitHub does not create a hosting account or complete a deployment.

## First connection

In the owner's Netlify account use **Add new project → Import an existing project → GitHub**, then select **tammarjan94/SWD**. Grant access to this repository only. Keep the source private. Use the repository root and production branch **main**. The root netlify.toml runs npm run verify and publishes only .swd-build/site with the functions in netlify/functions. Use the normal Git connection so a push triggers deployment. No access key belongs in this repository.

Choose the permanent production URL before users install. Netlify provides URL during builds. Rebuild if the domain changes so the QR code and WhatsApp use that address. Connect the Git integration before making the final check. A manual file upload would omit the scheduled job or disconnect future updates.

## Verification and cutover

1. Compare /bulletin.json from the working host with the new host before directing visitors to it. At preparation time the only shared monthly record was the January 2027 rainfall update based on the 7 December 2026 NOAA grid. The December outlook is a separate bundled issue. If more records have been issued, reconcile all of those records and any qualifying March source grid before switching.
2. Run node deploy/check-live.mjs with the new HTTPS origin and, optionally, the previous bulletin file. Check the same release from a phone, the region picker, QR code, WhatsApp URL and shared forecast update. A nonzero exit needs investigation. Verify the public production address, not a preview.
3. Check that the project belongs to the owner and the production deploy reports the Git commit. Push an approved change to main. Confirm a new successful deployment and matching swd-release.json on the website and installed web app. Do not move traffic until these checks pass.
4. Keep the former public address and schedule available for continuity until the archive checks pass. The previous domain, browser storage and Android configuration do not move between accounts automatically. Do not discard older saved forecasts.

## Updates

Use web/shell.html for the existing shell and web/public for the existing client. deploy/build.mjs adds the installation controls, generates icons from the original logo and generates the QR code. A build failure stops a bad release before it replaces the last good one. Do not edit build output. Production uses the private site-scoped Netlify Blobs store. The daily function runs at 02:00 UTC, which is 07:00 in Pakistan. A failed provider check preserves earlier issues. Preview builds cannot write to the production archive. Review the daily function logs if a provider or review is missing.

Only reviewed input exports can enable the 1 May R5.3 final and later December calendar. Use the checked schemas in ops/OPERATIONS.md, and stage an approved YYYY-may.json or YYYY-december.json under ops/hosted/web/worker/reviewed before the relevant release day. The 1 April outlook requires a valid previously stored March grid. Build tests never issue forecasts.

The new domain requires a one-time home screen installation. The website and installed web app then use the same deployment on subsequent online launches. The signed legacy TMD Android APK has its own release process. Preserve its signature and keep any signing key outside this repository.

## Local verification

With Node 24 run npm ci and npm run verify at the repository root. Tests use the December grid in the repository and disposable local storage. No hosting credentials are required. For a release rehearsal, set CONTEXT to production and URL to a test HTTPS origin before the build. Only a real production link and a subsequent Git-triggered deploy demonstrate a completed transfer.

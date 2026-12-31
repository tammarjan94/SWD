# Overall Sindh integrated monsoon view — 31 December 2026

The existing Seasonal Forecast now shows a combined four-month outlook, with no separate experimental card.

- Through 30 April PKT, the current Overall Sindh outlook is the sum of the four saved provisional monthly calendar estimates. The original December and April issues remain independently selectable under Issues. No forecast from Recovery11 is represented as available before the May cutoff.
- At 00:00 PKT on 1 May, the default Overall Sindh June, July and September forecasts come only from the validated original R5.3 May packet. August is reserved for Recovery11 W0. Without a qualified August issue, no complete monsoon total is shown; do not silently substitute the R5.3 August amount, zero, a stale forecast or any unqualified backup.
- The combination function sums exactly four finite nonnegative amounts and classifies the total using the original seasonal thresholds. The current engine safety policy deliberately cannot ingest an approved amount; this requires a separately authorized and qualified release mechanism.
- The original archived R5.3 May issue still exists and may be explicitly selected. Historical replays and the other seven regional algorithms are unchanged. The new presentation rules apply to live outlooks: Above Normal uses signed percentage departure from the historical mean, not forecast mm; Near/Below show amounts, normal and departure. The original category thresholds can differ from the arithmetic mean. Analogues and signals are obtained from the actual archived inputs, not fabricated. Final R5.3 similar years rank strictly earlier pre-May feature vectors; no verification targets are used.
- No changes to the frozen R5.3 or A3 scientific engines or their input/observation data. Recovery13 historical amounts 34/38 and A3 35/38 are retrospective; strict eligibility 0/38 and independent skill unknown. No scientific approval or qualified backup exists.
- The seed august-status.json is a locked review, not a public forecast. It has no real issues. Recovery13 simulation records, numeric values and future-timestamped records are rejected. A dated verified refusal can be read from a separately reviewed projection.

## Private collector and archive

The existing bridge reuses the exact supplied SWD-Recovery13-Final.zip (not embedded in public Git). Install and plan using:

```sh
python3 -B ops/august/bridge.py install --archive /absolute/private/SWD-Recovery13-Final.zip --runtime /absolute/private/Recovery13
python3 -B ops/august/bridge.py plan --runtime /absolute/private/Recovery13 --store /absolute/private/swd-august-store
```

Use the parent's pinned Python capture dependencies, a private persistent POSIX volume, and a trusted clock. The .disabled collector and cron drafts are not active. No qualified operational forecast executor exists, and no actual 2027 forecast or public automatic collector was created. A real collector installation and scientific release authorization would be required separately. Never upload the parent archive or private raw capture store to public Pages.

## Verification

```sh
npm ci --ignore-scripts --no-fund --no-audit
npm run verify
python3 phone/pack.py
bash qa/regression.sh
node --test qa/collector.cjs qa/rollover.cjs
node ops/replay.cjs
CHROMIUM=/path/to/chromium bash qa/pages.sh
CHROMIUM=/path/to/chromium python3 -B qa/feed.py
CHROMIUM=/path/to/chromium python3 -B ops/august/test_combined_browser.py /tmp/swd-local-screens
```

May scenarios are disposable software fixtures, not historical or real forecasts. No additional scientific research was performed.

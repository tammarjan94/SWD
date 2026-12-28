#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for f in engine.js weather.js frozen.js frozen.json verification.json annual.json zones.json season.js seasondata.js rainfall.js outlook.js region.js region.css sindh.json issues.js issued.json; do
 cmp "web/public/$f" "android/app/assets/$f"
done
cd android
for f in app/assets/{engine.js,weather.js,frozen.js,frozen.json,verification.json,annual.json,zones.json,season.js,seasondata.js,rainfall.js,outlook.js} region/provenance/Sindh-R5.3-Handover.zip;do
 grep -F "  $f" SOURCE-2.9.6.sha256 |sha256sum -c -
done
node checks/daily.js ../web/public
node region/checks/replay.js
node region/checks/calendar.js
for t in smoke systems regional earth analyst archive outlook paths; do node "checks/$t.cjs"; done
cd ../web
node checks/motion.cjs

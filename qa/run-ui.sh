#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p evidence
export BASE_URL=http://127.0.0.1:8789/
(cd web && exec node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js dev --config dist/server/wrangler.json --local --persist-to .wrangler/state --ip 127.0.0.1 --inspector-port 0 --port 8789) >/tmp/swd-local.log 2>&1 &
srv=$!
trap 'kill "$srv" 2>/dev/null || true' EXIT
for i in $(seq 1 70); do curl -sf "$BASE_URL" >/dev/null && break; sleep 1; done
curl -sf "$BASE_URL" |grep -q 'SWD Weather'
curl -fsS "${BASE_URL}bulletin.json"|cmp web/public/bulletin.json -
curl -fsSL "${BASE_URL}download"|cmp web/public/TMD-2.9.6.apk -
test "$(curl -s -o /dev/null -w '%{http_code}' "${BASE_URL}net/unknown")" = 400
echo 'PASS Worker shell, issue feed, signed APK download and route rejection.' >evidence/worker.log
python qa/ui.py web >evidence/web-ui.log 2>&1

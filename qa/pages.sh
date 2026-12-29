#!/usr/bin/env bash
set -euo pipefail
export CHROMIUM="${CHROMIUM:-$(command -v google-chrome)}"
export BASE_URL='http://127.0.0.1:9051/SWD/'
dir=$(mktemp -d)
ln -s "$PWD/.swd-build/site" "$dir/SWD"
python3 -m http.server 9051 --bind 127.0.0.1 --directory "$dir" >"$dir/log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; rm -rf "$dir"' EXIT
curl -sf --retry 5 --retry-connrefused "$BASE_URL" >/dev/null
python3 qa/ui.py pages
python3 qa/pages-pwa.py
python3 phone/qa/browser.py
python3 qa/wind.py

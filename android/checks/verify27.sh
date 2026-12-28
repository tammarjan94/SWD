#!/usr/bin/env bash
set -euo pipefail
ORIGINAL="${1:-$PWD/../tj/work56/app/assets/index.html}"
export RAW="${RAW:-$PWD/../raw}"
{ node tools/extract.cjs "$ORIGINAL"; node checks/parity.cjs "$ORIGINAL"; } >docs/current/parity.txt
for test in smoke systems regional earth analyst archive outlook; do
 echo "$test"
 node "checks/$test.cjs" >"docs/current/$test.txt"
done
echo 'Forecast and related regression tests passed'
node checks/monsoon.cjs >docs/current/monsoon.txt
node checks/reconcile.cjs >docs/current/reconcile.txt

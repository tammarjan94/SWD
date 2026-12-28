#!/usr/bin/env bash
# Standard libraries only. Regenerates the frozen study and 2.9 in a working copy.
set -euo pipefail
cd "$(dirname "$0")/.."
export PYTHONDONTWRITEBYTECODE=1
sha256sum -c TMD-2.9-Lab.apk.sha256
sha256sum -c results/unchanged.sha256
sha256sum -c --quiet results/2.9/Preserved.sha256
python3 research/inputs.py
node research/predict.js
sha256sum -c research/frozen.sha256
python3 research/development.py
python3 research/score.py
python3 research/diagnose.py
python3 research/report.py
node research/fit.js
node research/selection.js
node research/predict29.js
sha256sum -c --quiet research/forecast29.sha256
python3 research/score29.py
python3 research/transfer.py score
python3 research/boundaries.py
python3 research/report29.py
python3 build/portable.py
node tests/check.js
node tests/terciles.js
python3 tests/audit.py
sha256sum -c --quiet research/forecast29.sha256
sha256sum -c --quiet results/2.9/Preserved.sha256
echo 'PASS compact replay. See REPLAY.md for the separate browser, source data and Android checks.'

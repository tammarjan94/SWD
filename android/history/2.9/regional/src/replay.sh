#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1
python src/bridge.py
node src/train.js
node src/eval.js
python src/check_scale.py
node src/verify.js
python src/audit.py
python src/build.py

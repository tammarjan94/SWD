#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export PYTHONDONTWRITEBYTECODE=1
(cd ../.. && sha256sum --quiet -c CONTENTS.sha256)
sha256sum --quiet -c locked.sha256
python3 model.py
sha256sum --quiet -c locked.sha256
python3 score.py
python3 diagnostics.py
python3 audit.py
python3 build.py
echo "PASS TMD 2.9.1 research rebuild"

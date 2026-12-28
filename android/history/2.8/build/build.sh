#!/usr/bin/env bash
# Requires Android SDK Build Tools on PATH and a keystore supplied outside this tree.
set -euo pipefail
cd "$(dirname "$0")/.."
variant=${1:-trial}
: "${TMD_KEYSTORE:?Set TMD_KEYSTORE to the keystore path}"
: "${TMD_ALIAS:?Set TMD_ALIAS to the signing alias}"
: "${TMD_PASSWORD:?Set TMD_PASSWORD in the environment}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
python3 build/pack.py "$variant" "$work/raw.apk"
zipalign -f 4 "$work/raw.apk" "$work/aligned.apk"
out=TMD-2.8-Lab.apk
if [[ "$variant" == release ]]; then out=TMD-2.8.apk; fi
apksigner sign --ks "$TMD_KEYSTORE" --ks-key-alias "$TMD_ALIAS" --ks-pass env:TMD_PASSWORD --v4-signing-enabled false --out "$work/app.apk" "$work/aligned.apk"
apksigner verify --verbose --print-certs "$work/app.apk" > "$work/verify.txt"
if [[ "$variant" == release ]]; then
    grep -q 'SHA-256 digest: f1280960e7c9f0c27beebb91fe2ce7eb91364e65668eb9461a382e760aaae856' "$work/verify.txt" || { echo 'Wrong certificate for official package'; exit 1; }
fi
zipalign -c 4 "$work/app.apk"
aapt dump badging "$work/app.apk" >> "$work/verify.txt"
cp "$work/app.apk" "$out"
cp "$work/verify.txt" results/android.txt
sha256sum "$out" > "$out.sha256"

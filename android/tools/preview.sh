#!/usr/bin/env bash
# Test-only package, separate data and temporary certificate. Never used for upgrades.
set -euo pipefail
root=$(cd "$(dirname "$0")/..";pwd)
bt="${BT:-$root/.android/android-14}"
jar="${JAR:-$root/.android/android-34/android.jar}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$root/app"
sed -e 's/package="pk.tmd.weather"/package="pk.tmd.weather.swdpreview"/' \
 -e 's/android:name="\./android:name="pk.tmd.weather./g' \
 -e 's/android:label="SWD"/android:label="SWD Preview"/' AndroidManifest.xml >"$tmp/AndroidManifest.xml"
"$bt/aapt" package -f -M "$tmp/AndroidManifest.xml" -S res -A assets -I "$jar" -F "$tmp/test.apk"
unzip -pq "$root/out/SWD-2.9.7-unsigned.apk" classes.dex >"$tmp/classes.dex"
(cd "$tmp" && zip -q test.apk classes.dex)
"$bt/zipalign" -f 4 "$tmp/test.apk" "$tmp/aligned.apk"
export SWD_TEMP_PASSWORD="$(openssl rand -hex 24)"
keytool -genkeypair -keystore "$tmp/local.p12" -storepass:env SWD_TEMP_PASSWORD -keypass:env SWD_TEMP_PASSWORD -alias preview -dname "CN=SWD Local Preview" -keyalg RSA -keysize 3072 -validity 1825 >/dev/null
file="$root/out/SWD-2.9.7-Preview.apk"
"$bt/apksigner" sign --ks "$tmp/local.p12" --ks-pass env:SWD_TEMP_PASSWORD --out "$file" "$tmp/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$file"
"$bt/zipalign" -c 4 "$file"
"$bt/aapt" dump badging "$file" | grep -E '^(package:|launchable-activity:|application-label:)'
cmp <("$bt/aapt" dump resources "$file"|grep 'spec resource'|sed 's/pk.tmd.weather.swdpreview/pk.tmd.weather/g') <("$bt/aapt" dump resources "$root/out/SWD-2.9.7-unsigned.apk"|grep 'spec resource')
for f in assets/*;do cmp "$f" <(unzip -p "$file" "$f");done
echo 'Preview package, resource IDs and all local assets verified.'

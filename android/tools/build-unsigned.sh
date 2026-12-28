#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/..";pwd)
cd "$root/app"
sdk="${SDK_DIR:-$root/.android}"
bt="${BT:-$sdk/android-14}"
jar="${JAR:-$sdk/android-34/android.jar}"
ecj="${ECJ:-$sdk/ecj.jar}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$root/out"
for js in assets/*.js; do node --check "$js"; done
"$bt/aapt" package -f -m -J "$tmp" -M AndroidManifest.xml -S res -I "$jar"
java -jar "$ecj" -proc:none -1.8 -encoding UTF-8 -classpath "$jar" -d "$tmp/bin" *.java "$tmp/pk/tmd/weather/R.java"
"$bt/d8" --lib "$jar" --min-api 26 --output "$tmp" "$tmp"/bin/pk/tmd/weather/*.class
"$bt/aapt" package -f -M AndroidManifest.xml -S res -A assets -I "$jar" -F "$tmp/app.apk"
(cd "$tmp" && zip -q app.apk classes.dex)
"$bt/zipalign" -f 4 "$tmp/app.apk" "$tmp/TMD-2.9.6-unsigned.apk"
"$bt/zipalign" -c 4 "$tmp/TMD-2.9.6-unsigned.apk"
"$bt/aapt" dump badging "$tmp/TMD-2.9.6-unsigned.apk" > "$tmp/badging"
grep -F "package: name='pk.tmd.weather' versionCode='15' versionName='2.9.6'" "$tmp/badging"
"$bt/aapt" dump permissions "$tmp/TMD-2.9.6-unsigned.apk"
for f in assets/*;do cmp "$f" <(unzip -p "$tmp/TMD-2.9.6-unsigned.apk" "$f");done
cp "$tmp/TMD-2.9.6-unsigned.apk" "$root/out/TMD-2.9.6-unsigned.apk"
echo "Unsigned APK in out/"

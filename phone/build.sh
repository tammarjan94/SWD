#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
sdk="$root/android/.android"
bt="$sdk/android-14"
jar="$sdk/android-34/android.jar"
src="$root/phone/app"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{src,bin,assets/site} "$root/phone/out"
cp -R "$src/res" "$tmp/res"
cp .swd-build/site/swd-android.json "$tmp/assets/release.json"
sha=$(node -p "require('./.swd-build/site/swd-android.json').sha256")
bundle="$root/.swd-build/site/swd-$sha.zip"
echo "$sha  $bundle" | sha256sum -c -
unzip -q "$bundle" -d "$tmp/assets/site"
for js in "$tmp"/assets/site/*.js;do node --check "$js";done
mkdir -p "$tmp/res/mipmap-xxxhdpi"
cp "$tmp/assets/site/swd-192.png" "$tmp/res/mipmap-xxxhdpi/ic_launcher.png"
"$bt/aapt" package -f -m -J "$tmp/src" -M "$src/AndroidManifest.xml" -S "$tmp/res" -I "$jar"
java -jar "$sdk/ecj.jar" -proc:none -1.8 -encoding UTF-8 -classpath "$jar" -d "$tmp/bin" "$src"/*.java "$tmp/src/pk/swd/weather/R.java"
"$bt/d8" --lib "$jar" --min-api 26 --output "$tmp" "$tmp"/bin/pk/swd/weather/*.class
"$bt/aapt" package -f -M "$src/AndroidManifest.xml" -S "$tmp/res" -A "$tmp/assets" -I "$jar" -F "$tmp/app.apk"
(cd "$tmp" && zip -q app.apk classes.dex)
apk="$root/phone/out/SWD-3.0.0-unsigned.apk"
"$bt/zipalign" -f 4 "$tmp/app.apk" "$apk"
"$bt/zipalign" -c 4 "$apk"
"$bt/aapt" dump badging "$apk" > "$tmp/badging"
grep -F "package: name='pk.swd.weather' versionCode='1' versionName='3.0.0'" "$tmp/badging"
"$bt/aapt" dump permissions "$apk"
python3 - "$apk" "$bundle" <<'PY'
import sys,zipfile
with zipfile.ZipFile(sys.argv[1]) as app,zipfile.ZipFile(sys.argv[2]) as site:
    assert app.testzip() is None
    for asset in site.namelist():
        assert app.read('assets/site/'+asset)==site.read(asset),asset
    print(len(site.namelist()),'verified offline files')
PY

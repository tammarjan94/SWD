#!/usr/bin/env bash
# Separate ID and disposable signing identity for a side-by-side Android preview.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/phone"
cp -R phone/app phone/build.sh "$work/phone/"
ln -s "$PWD/android" "$work/android"
ln -s "$PWD/.swd-build" "$work/.swd-build"
sed -i -e 's/package="pk.swd.weather"/package="pk.swd.weather.windpreview"/' \
       -e 's/android:name="\.Home"/android:name="pk.swd.weather.Home"/' \
       -e 's/android:name="\.WindActivity"/android:name="pk.swd.weather.WindActivity"/' \
       -e 's/android:label="SWD"/android:label="SWD Wind"/' "$work/phone/app/AndroidManifest.xml"
# Keep Java and resource namespaces identical to the tested production code.
sed -i -e 's/ -m -J/ --custom-package pk.swd.weather -m -J/' \
       -e "s/name='pk.swd.weather'/name='pk.swd.weather.windpreview'/" "$work/phone/build.sh"
bash "$work/phone/build.sh"
bt=android/.android/android-14
apk=phone/out/SWD-Wind-1.3-Preview.apk
mkdir -p phone/out
keytool -genkeypair -alias preview -keystore "$work/preview.p12" -storepass android -keyalg RSA \
  -keysize 2048 -validity 3650 -dname 'CN=SWD Wind Preview'
"$bt/apksigner" sign --ks "$work/preview.p12" --ks-pass pass:android --out "$apk" "$work"/phone/out/*-unsigned.apk
"$bt/apksigner" verify --print-certs "$apk"
"$bt/aapt" dump badging "$apk" > "$work/badging"
grep -F "launchable-activity: name='pk.swd.weather.Home'" "$work/badging"
sha256sum "$apk"

#!/usr/bin/env bash
set -euo pipefail
pkg=pk.swd.weather
device_log(){ adb logcat -d -v brief -s SWDWeather:I AndroidRuntime:E chromium:E; }
trap 'device_log; adb shell svc wifi enable; adb shell svc data enable' EXIT
wait_log(){
  for ((i=0;i<30;i++)); do
    if grep -qF "$1" <<<"$(device_log)"; then return 0; fi
    sleep 2
  done
  echo "Missing $1"; exit 1
}
launch(){
  adb shell am force-stop "$pkg"
  adb logcat -c
  adb shell am start -W -n "$pkg/.Home"
  wait_log 'Ready '
}
adb shell input keyevent 82\nadb shell wm dismiss-keyguard || true\nadb shell settings put global window_animation_scale 0
adb shell dumpsys webviewupdate | head -12 || true
adb install "$RUNNER_TEMP/seed.apk"
seed=$(node -p "require('./.swd-build/site/swd-android.json').sha256.slice(0,12)")
adb shell svc wifi disable
adb shell svc data disable
sleep 3
launch
wait_log "Ready $seed"
wait_log 'Retaining saved interface'
echo 'PASS first launch offline'
device_log
adb shell svc data enable
adb shell svc wifi enable
wait_log 'Applying '
updated=$(device_log | awk '/Applying / {print $NF}' | tail -1 | tr -d '\r')
[[ "$updated" != "$seed" && "$updated" =~ ^[a-f0-9]{12}$ ]]
wait_log "Ready $updated"
echo 'PASS automatic update on reconnect'
device_log
sleep 3
adb shell svc wifi disable
adb shell svc data disable
sleep 3
launch
wait_log "Ready $updated"
wait_log 'Retaining saved interface'
echo 'PASS saved update after offline restart'
device_log
adb shell svc wifi enable
adb shell svc data enable
wait_log "Current $updated"
echo 'PASS no second download for an unchanged version'
if [[ -f phone/release/SWD-3.0.0.apk ]];then
  adb uninstall "$pkg"
  adb install phone/release/SWD-3.0.0.apk
  launch
  wait_log "Ready $updated"
  echo 'PASS signed SWD APK'
fi

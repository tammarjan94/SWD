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
adb shell input keyevent 82
adb shell wm dismiss-keyguard || true
adb shell settings put global window_animation_scale 0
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
# Exercise the actual preview package on a clean offline device. The website
# cannot supply a native activity to older installations.
if [[ -f phone/out/SWD-Wind-1.3-Preview.apk ]];then
  preview=pk.swd.weather.windpreview
  adb shell svc wifi disable
  adb shell svc data disable
  sleep 2
  adb install phone/out/SWD-Wind-1.3-Preview.apk
  adb logcat -c
  adb shell am start -W -n "$preview/pk.swd.weather.Home"
  wait_log 'Ready '
  sleep 2
  adb shell uiautomator dump /sdcard/wind.xml
  adb exec-out cat /sdcard/wind.xml > "$RUNNER_TEMP/wind.xml"
  earth_target=$(python3 - "$RUNNER_TEMP/wind.xml" <<'PY'
import re, sys, xml.etree.ElementTree as ET
nodes=ET.parse(sys.argv[1]).iter("node")
for n in nodes:
    if "Earth" in [n.get("text"), n.get("content-desc")]:
        x,y,x2,y2=map(int,re.findall(r'\d+',n.get("bounds")))
        print((x+x2)//2, (y+y2)//2)
        break
else:
    raise SystemExit("Could not find Earth in the SWD navigation")
PY
  )
  read -r x y <<< "$earth_target"
  adb shell input tap "$x" "$y"
  sleep 2
  adb shell dumpsys activity activities > "$RUNNER_TEMP/wind-screen"
  grep -E '(topResumedActivity|mResumedActivity).*WindActivity' "$RUNNER_TEMP/wind-screen"
  adb shell input keyevent 4
  sleep 2
  adb shell dumpsys activity activities > "$RUNNER_TEMP/wind-return"
  grep -E '(topResumedActivity|mResumedActivity).*windpreview/.*Home' "$RUNNER_TEMP/wind-return"
  echo 'PASS SWD Wind preview, Earth opens WindActivity, Android Back returns to SWD'
  # Run the same tap online. A provider outage is separate from the offline
  # routing assertion above. Only capture the foreground map on this clean emulator.
  adb shell svc data enable
  adb shell svc wifi enable
  sleep 6
  adb shell input tap "$x" "$y"
  controls=false
  for i in {1..8}; do
    sleep 3
    if timeout 9 adb shell uiautomator dump /sdcard/online.xml >/dev/null; then
      adb exec-out cat /sdcard/online.xml > "$RUNNER_TEMP/online.xml"
      if grep -qF 'SWD city search' "$RUNNER_TEMP/online.xml" && grep -qF 'Smart Analysis' "$RUNNER_TEMP/online.xml";then
        controls=true
        break
      fi
    fi
  done
  sleep 6
  adb shell dumpsys activity activities > "$RUNNER_TEMP/wind-online"
  grep -E '(topResumedActivity|mResumedActivity).*windpreview/.*WindActivity' "$RUNNER_TEMP/wind-online"
  adb exec-out screencap -p > "$RUNNER_TEMP/SWD-Wind-Android.png"
  if [[ "$controls" == true ]];then
    echo 'PASS live Android Earth viewer exposes SWD search and Smart Analysis'
  else
    echo '::warning::Could not confirm the hosted Earth controls online. Inspect the emulator capture.'
  fi
fi

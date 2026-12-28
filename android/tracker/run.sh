#!/usr/bin/env bash
set -eu
cpjson=${JSON_JAR:-../data26/json.jar}
python3 tracker/prepare.py "${1:-../data26/h}"
java -jar .android/ecj.jar -proc:none -1.8 -classpath "$cpjson" -d out/jtest app/Motion.java checks/MotionTest.java tracker/Replay.java
java -cp "out/jtest:$cpjson" pk.tmd.weather.MotionTest >docs/current/motion.txt
java -cp "out/jtest:$cpjson" pk.tmd.weather.Replay
node tracker/verify.cjs
python3 tracker/summary.py

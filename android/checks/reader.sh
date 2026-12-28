#!/usr/bin/env bash
set -eu
cpjson=${JSON_JAR:-../data26/json.jar}
java -jar .android/ecj.jar -proc:none -1.8 -classpath "$cpjson" -d out/jtest app/Motion.java app/Scan.java checks/scans/*.java
java -Djava.awt.headless=true -cp "out/jtest:$cpjson" pk.tmd.weather.ReaderCheck "${1:-../data26/h}"

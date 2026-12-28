#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
: "${JSON_JAR:?Supply Android-compatible org.json jar}"
: "${ECJ:?Supply ECJ jar}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
java -jar "$ECJ" -proc:none -17 -encoding UTF-8 -classpath "$JSON_JAR" -d "$tmp" app/AnnualGrid.java app/Archive.java checks/AnnualCheck.java
if [[ $# -eq 2 ]]; then
  (cd annual;python - <<'PY'
from model import *
out=[]
for y in range(2019,2027):
 for m in range(1,13):
  if (y,m)>(2026,9):break
  f=[forecast(y,m,i,True) for i in range(24)]
  out.append(dict(month=m,values=[r['raw'] for r in f],scores=[[r['k'],*r['p']]for r in f]))
print(json.dumps(out))
PY
  ) >"$tmp/expected.json"
  set -- "$@" "$tmp/expected.json"
fi
java -cp "$tmp:$JSON_JAR" pk.tmd.weather.AnnualCheck "$@"

"""Only pre-existing forecasts and pre-issue fields enter the prediction step."""
import csv,json
from pathlib import Path
base=Path(__file__).resolve().parent
def cut(row):
    return {'site':int(row['site']),'target':row['target'],'prob':[float(row['new_'+k]) for k in ('below','near','above')],'mm':float(row['new_estimate'])}
with (base/'tmd27.csv').open() as f:
    masked=[cut(r) for r in csv.DictReader(f)]
assert len(masked)==288
(base/'archive27.json').write_text(json.dumps(masked,separators=(',',':')))

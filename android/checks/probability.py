"""Independent implementation check against the full-precision Python ensemble."""
import pandas as pd,numpy as np
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'research'
x=pd.read_csv(P/'hindcasts.csv.gz').query("period=='test' and variable=='p' and months==1").reset_index(drop=True)
ref=P/'python-reference.csv.gz'
a=pd.read_csv(ref).values
err=np.abs(x[['below','near','above']].values-a).max(1)
assert len(err)==9504 and err.max()<.0000051
print('PASS Python and packaged JavaScript results for 9,504 forecasts. Max discrepancy including five-decimal CSV rounding',err.max())

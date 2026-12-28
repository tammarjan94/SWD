"""Export CatBoost oblivious trees and regularised logistic coefficients for local inference."""
from learn import *
from tempfile import TemporaryDirectory
import gzip
df,x=panel()
def make(end):
 m=models()
 fit=df.yr<=end
 linear=m['logit'].fit(x[fit],df.y[fit])
 scale,lr=linear.steps[0][1],linear.steps[1][1]
 cat=m['cat'].fit(x[fit],df.y[fit])
 with TemporaryDirectory() as d:
  q=Path(d)/'cat.json'
  cat.save_model(str(q),format='json')
  obj=json.loads(q.read_text())
 trees=[[[[s['float_feature_index'],s['border']] for s in tr['splits']],tr['leaf_values']] for tr in obj['oblivious_trees']]
 assert obj['scale_and_bias']==[1,[0,0,0]]
 return {'year':end,'mean':scale.mean_.tolist(),'std':scale.scale_.tolist(),'coef':lr.coef_.tolist(),'bias':lr.intercept_.tolist(),'trees':trees}
for end in [2009,2012,2015,2018,2019,2024]:
 obj=make(end)
 data=json.dumps(obj,allow_nan=False,separators=(',',':'))
 if end==2024:(A/'forest.json').write_text(data)
 else:(P/f'forest-{end}.json.gz').write_bytes(gzip.compress(data.encode(),mtime=0))
 print(end,len(data),flush=True)

"""Bundle the portable regional outlook with no online dependencies."""
import json,csv
from pathlib import Path
def load(k):return json.loads(Path('data',k+'.json').read_text())
D={k:load(k)for k in ['ocean','regions','boxes','observed','guidance','fits','spread','groupfit']}
D['members']=load('member-monthly')
D['control']={q['year']+'-'+q['month']+'-'+q['province']:q['pooled']for q in csv.DictReader(open('results/Province-control.csv'))}
js='\n'.join(Path('src',p+'.js').read_text()for p in ['engine','groups','issue','view'])
html=Path('src/page.html').read_text().replace('/*DATA*/',json.dumps(D,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('</','<\\/')).replace('/*CODE*/',js)
assert html.count('</script>')==1
Path('../TMD-2.9.2-Regional.html').write_text(html)

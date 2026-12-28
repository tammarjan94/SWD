"""Simulated Lab exports from the 2025–26 replay, including one legacy pair."""
import csv,json,subprocess,sys,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'research'))
from saved_month import compute,load
data=json.loads((root/'results/predictions.json').read_text())
trial=json.loads((root/'results/2.9/Forecasts.json').read_text())
old=json.loads((root/'app/assets/trials.json').read_text())
def index(rows):return {(r['target'],r['site']):r for r in rows}
v=index(trial);checks=index(old)
def batch(date,legacy=False):
    a=[dict(r,**({} if legacy else {k:v[date,r['site']][k] for k in ['prob29','mm29']}),
            actual=checks[date,r['site']]['observed_mm']) for r in data if r['target']==date]
    payload={'rows':a,'day':a[0]['issue']+'-19','target':date}
    return subprocess.run(['node','-e',"""const fs=require('node:fs'),vm=require('node:vm');
      const ctx=vm.createContext({Outlook:require('./app/assets/outlook'),data:JSON.parse(fs.readFileSync(0,'utf8'))});
      process.stdout.write(vm.runInContext(fs.readFileSync('app/assets/lab.js','utf8')+'\\nLab.csv(data)',ctx));"""],
      cwd=root,text=True,input=json.dumps(payload),check=True,capture_output=True).stdout
with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp)/'month.csv';folder=Path(sys.argv[1])
    for date in sorted({r['target'] for r in data if r['target']>='2025-01'}):
        p.write_text(batch(date))
        result,versions,inputs=compute(p,folder)
        assert len(result)==18 and versions==['27','28','29']
        for r in result:
            t=checks[date,r['site']]
            assert all(r[k]==t[k] for k in ['obs','ch','gpcp','call27','call28'])
            pr=v[date,r['site']]['prob29'];assert r['call29']==pr.index(max(pr))
    print('PASS all three versions, 144 forecasts and both secondary comparisons, using simulated CSV exports and archived grids.')
    p.write_text(batch('2025-06',True))
    assert compute(p,folder)[1]==['27','28']
    text=batch('2026-07');p.write_text(text.rsplit(',',1)[0]+',')
    assert compute(p,folder)[0][-1]['obs_hit29']==''
    for broken in [text.replace('2026-06-19','2026-07-19'),text.rsplit(',',1)[0]+',nan',text.splitlines()[0],text+'\n'+text.splitlines()[1]]:
        p.write_text(broken)
        try:load(p)
        except ValueError:pass
        else:raise AssertionError('Malformed export accepted')
    print('PASS legacy pair, pending ERA5, invalid issue, non-finite rain and incomplete or duplicate batch.')

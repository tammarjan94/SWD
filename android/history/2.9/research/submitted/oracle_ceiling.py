"""DIAGNOSTIC ONLY - DELIBERATE LEAKAGE. Uses the TARGET month's observed indices to bound what perfect
driver forecasts could add. Never a forecast. Run: python3 oracle_ceiling.py <handoff dir>"""
import sys,re
from pathlib import Path
src=(Path(__file__).parent/'experiment.py').read_text()
assert "i=ix(y,m)-2 " in src
src=src.replace("i=ix(y,m)-2 ","i=ix(y,m)   ").replace("# fixed 50/50","raise SystemExit(run_oracle())\n# fixed 50/50")
src=src.replace("out={};chosen={}","out={};chosen={}\nFAMILIES={k:v for k,v in FAMILIES.items() if k in ('all_signals_logit','three_class_specific','random_forest')}")
src=src.replace("rng=np.random.default_rng(0)\n","""rng=np.random.default_rng(0)
def run_oracle():
    for fam in FAMILIES:
        for n,ys in periods.items():
            t=np.concatenate([truth(y) for y in ys]);c=np.vstack([out[fam][y] for y in ys]).argmax(1)
            txt=f'ORACLE_DIAGNOSTIC,{n},{fam},{len(t)},{int((c==t).sum())},{100*(c==t).mean():.1f}'
            print(txt);(O/'oracle_ceiling.csv').open('a').write(txt+'\\n')
    return 0
""")
exec(compile(src,'oracle','exec'),{'__name__':'__main__','__file__':str(Path(__file__).resolve())})

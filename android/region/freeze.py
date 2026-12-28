"""Compile the existing frozen reference-specific and shared R5.3 issues for Android.
Only the QA fixture and the independent observation layer read verification ledgers.
"""
import sys,json
from pathlib import Path
BASE_DIR=Path(__file__).resolve().parent
A=BASE_DIR.parent/'app/assets'
sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
from model53 import prepare,features,BASE,shape,norm,center,result,SID,N,YRS,np,pd
def write(p,d):
    p.write_text(json.dumps(d,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')
def compact(f,phase,y,t,season):
    """Primal form of model53.regression; fit only on the previous t seasons."""
    if t<3:return None
    a=f[:t];ph=phase[:t]
    if season:
        a=a.mean(2,keepdims=True);ph=ph[:,:,:1]
    else:
        ph=np.concatenate([ph,np.tile(np.eye(4),(t,6,1,1))],-1)
    mean=a.mean((0,1));std=np.maximum(a.std((0,1)),1e-5)
    z=np.clip((a-mean)/std,-3,3)
    if not season:z=np.concatenate([z,.75*center_month(z)],-1)
    X=z.reshape(-1,z.shape[-1]);P=ph.reshape(-1,ph.shape[-1]);G=P@P.T
    K=(X@X.T/X.shape[1])*(1+.65*G)+.33*G+.35
    b=y[:t].reshape(-1)
    alpha=np.linalg.solve(K+np.eye(len(b))*(3 if season else 6),b)
    W=np.vstack((np.ones(len(b)),P.T))*alpha
    slopes=(W@X/X.shape[1]); slopes[1:]*=.65
    intercept=W.sum(1)*.33;intercept[0]=.35*alpha.sum()
    return dict(mu=mean.tolist(),sd=std.tolist(),w=np.column_stack((intercept,slopes)).tolist())
def center_month(x):return x-x.mean(2,keepdims=True)
def compile_all():
    s,m,q,h,e,back=prepare()
    heads=result('choices').query('model=="R53"').set_index(['year','reference'])
    B,P=features(q);X=np.concatenate([B[k]for k in BASE],-1)
    scale=np.maximum(shape(s.hi)-shape(s.lo),35)
    tot=np.zeros((15,6,1));err=np.zeros((15,6,4))
    book={};regions={'Southeast Sindh':1,'East Sindh':2,'Lower Sindh · inland':24,'Sindh coast':25,'Western Sindh · plains':5,'Upper Sindh':4}
    for t,y in enumerate(YRS):
        issue=dict(season=compact(X,P,tot,t,True),month=compact(X,P,err,t,False),regions={})
        for i,j in enumerate(e):
            row=s.iloc[t*N+j];reg=regions[row.region]
            issue['regions'][reg]=dict(phase=row.phase,idx=int(P[t,i,0].argmax()),X=X[t,i].tolist(),sources={})
        for j in range(N):
            ix=t*N+j;r=s.iloc[ix];mo=m.iloc[ix*4:ix*4+4];reg=regions[r.region]
            entry=issue['regions'][reg]
            rule=heads.loc[(y,r.reference)]
            assert rule.last_allowed<y and r.year==y
            src=r.reference if r.series=='grid' else 'climat'+str(r.series)
            entry['sources'][src]=dict(base=float(r.R5),one=float(r.R5_one),lo=[float(r.lo)]+mo.lo.tolist(),hi=[float(r.hi)]+mo.hi.tolist(),
                timing=mo.Timing.tolist(),peak=mo.PeakMix.tolist(),totalRule=rule.season_option,monthRule=rule.month_option)
        book[y]=issue
        if y!=YRS[-1]:
            # Reveal the completed season solely for subsequent issue years.
            obs=h[t,e];summ=obs.sum(-1,keepdims=True)
            tot[t]=np.clip((summ-shape(s.R5)[t,e])/scale[t,e],-1.5,1.5)
            err[t]=np.clip(center(np.log((obs+3)/(shape(m.Timing)[t,e]+3))),-1.65,1.65)
    write(A/'frozen.json',book)
    obs={};tests=[]
    ls=result('season-ledger').sort_values(SID).reset_index(drop=True)
    lm=result('month-ledger').sort_values(SID+['month']).reset_index(drop=True)
    assert ls[SID].equals(s[SID]) and lm[SID+['month']].equals(m[SID+['month']])
    for idx,r in ls.iterrows():
        y=int(r.year);reg=regions[r.region];src=r.reference if r.series=='grid'else 'climat'+str(r.series)
        k=f'{y}/{reg}/{src}'
        def both(col):
            vals=[r[col]]+lm.iloc[idx*4:idx*4+4][col].tolist()
            return [None if pd.isna(v) else v for v in vals]
        obs[k]=both('observed')
        tests.append(dict(key=k,expected=both('R53'),common=both('R53One'),labels=both('R53_class'),actual=both('actual'),prior=bool(r.R4_hit) if src=='era' else False))
    write(A/'verification.json',obs)
    write(BASE_DIR/'checks/expect.json',tests)
    print('Built',len(book),'May issues,',len(tests),'source series')
if __name__=='__main__':compile_all()

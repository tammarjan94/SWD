// Fit three L2 logistic classifiers to area records from completed seasons.
// A small directional prior resists spurious sign changes in short training windows.
'use strict';
const fs=require('fs'),read=k=>JSON.parse(fs.readFileSync('data/'+k+'.json'));
const D={regions:read('regions'),observed:read('observed'),guidance:read('guidance')};
const E=require('./engine.js')(D),{dot,logistic}=E;
const prior=[[0,.57,.15,.14,0,0,0,0,0,0,.06],[.22,-.35,-.12,-.08,.1,0,0,0,0,0,.08],[0,.57,.15,.14,0,0,0,0,0,0,.06]];
function solve(A,b){
 const n=A.length;
 for(let k=0;k<n;k++){
  const d=A[k][k];E.check(d>1e-8,'Singular Hessian');
  for(let j=k;j<n;j++)A[k][j]/=d;b[k]/=d;
  for(let i=0;i<n;i++)if(i!==k){
   let f=A[i][k];for(let j=k;j<n;j++)A[i][j]-=f*A[k][j];b[i]-=f*b[k];
  }
 }
 return b;
}
function fit(mode,through){
 const rows=[];
 for(let y=2019;y<=through;y++)for(const m of E.options[mode])for(const r of D.regions)if(r.level==='zone'){
  const f=E.features(D.guidance[E.issueKey(mode,y,m)],mode,m,r.id);
  rows.push({x:f.x,p:f.cm.p,obs:E.truth('GPCC',r.id,f.ms,y).k});
 }
 function one(k){
  const a=prior[k].slice(),n=a.length,lambda=40;
  for(let iter=0;iter<30;iter++){
   const g=a.map((v,j)=>lambda*(prior[k][j]-v));
   const H=a.map((_,j)=>a.map((_,l)=>j===l?lambda:0));
   for(const row of rows){
    const x=row.x[k],p=row.p[k],v=logistic(dot(x,a)+Math.log(p/(1-p)));
    for(let j=0;j<n;j++){
     g[j]+=x[j]*((row.obs===k?1:0)-v);
     for(let h=0;h<n;h++)H[j][h]+=x[j]*x[h]*v*(1-v);
    }
   }
   const step=solve(H,g);step.forEach((v,j)=>a[j]+=v);
   if(Math.max(...step.map(Math.abs))<1e-10)return a;
  }
  throw Error('No convergence');
 }
 return {through,n:rows.length,coef:[0,1,2].map(one)};
}
D.fits={};
for(const mode of Object.keys(E.options)){
 if(mode==='multi')continue;
 D.fits[mode]={};
 for(let y=2020;y<=2024;y++)D.fits[mode][y]=fit(mode,y);
}
fs.writeFileSync('data/fits.json',JSON.stringify(D.fits)+'\n');

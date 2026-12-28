'use strict';
// Refit only as a diagnostic. Neither fields.json nor the 2.9 weights are written.
const data=require('../fields.json'),row=data['2018-06'].CFSv2prate;
const f=require('../fit'),T=require('../../app/assets/terciles'),O=require('../../app/assets/outlook');
const points=require('../../app/assets/sites.json'),old=require('../../results/predictions.json');
const forecasts=require('../../results/2.9/Forecasts.json');
const fs=require('fs'),path=require('path');
const days=[...require('../days27.json'),...require('../observations.json')];
for(const lead of row)for(const k of ['local','box'])for(const i in lead[k])if(lead[k][i]!==null)lead[k][i]*=86400;
const fits={};for(let y=2020;y<=2024;y++)fits[y]=f.fit(y,24);
const checks=old.map((p,i)=>{
 const id=p.site,t=O.index(p.target),yr=+p.target.slice(0,4);
 const x={enabled:true,prob:p.prob27,...f.climatology(points.find(s=>s.site===id),t)};
 const a=T.run(x,f.grid(t,id),fits[Math.min(2024,yr-1)],id,t);
 const mm=days.find(z=>z.site===id&&z.target===p.target).rain.reduce((s,v)=>s+v,0);
 const y=O.category(Math.round(10*mm)/10,x.cuts),q=forecasts[i].prob29;
 return {yr,hit:O.vote(a.prob)===y,flip:O.vote(a.prob)!==O.vote(q),diff:Math.max(...q.map((v,j)=>Math.abs(a.prob[j]-v)))};
});
for(const y of [true,false]){
 let r=checks.filter(z=>(z.yr<2025)===y);
 console.log('May 2018 raw unit sensitivity,',r.length,'cases,',r.filter(z=>z.hit).length,'hits,',r.filter(z=>z.flip).length,'changed calls, max probability difference',Math.max(...r.map(z=>z.diff)));
}

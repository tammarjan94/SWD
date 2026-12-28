// Same fixtures and assertions as TMD 2.9.6 checks/MotionTest.java.
'use strict'
const {evaluate,frame,N,east,north}=require('node:vm').runInThisContext(require('node:fs').readFileSync('public/motion.js','utf8')+';WebMotion')
const T=1800000000000, M=60000;
let n=0
function check(ok,label){require('node:assert')(ok,label);n++}
function make(i,...spec){
 const grid=new Uint8Array(N*N)
 for(let j=0;j<spec.length;j+=4)for(let p=0;p<grid.length;p++)
  if(Math.hypot(east(p)-spec[j],north(p)-spec[j+1])<=spec[j+3])grid[p]=spec[j+2];
 return frame(T+(i-3)*15*M,grid);
}
const path=(x,y,dx,dy,...strength)=>Array.from({length:4},(_,i)=>make(i,x+dx*(i-3),y+dy*(i-3),strength[i]??2,6))
const run=f=>evaluate(f,T),first=o=>o.tracks[0],state=(o,label)=>o.state===label;
let f=path(-24,0,10,0);
        const app=run(f),a=first(app);
        check(state(app,"Approaching")&&a.speed==40&&a.heading==="E","Approaching east at 40 km/h");
        check(a.start==T+21*M&&a.end==T+51*M,"Projected entry and exit use the footprint");
        check(state(evaluate(f,T+30*M),"Over the area"),"Scan age advances the track");
        check(!first(evaluate(f,T+49*M)).hasOwnProperty("start"),"Age limits suppress precise times");
        check(state(evaluate(f,T+61*M),"Scan too old"),"Old data rejected");
        check(state(evaluate(f,T-3*M),"Scan too old"),"Future data rejected");
        const miss=run(path(-24,24,10,0));
        check(state(miss,"Likely bypass")&&!first(miss).hasOwnProperty("start"),"Lateral pass");
        check(state(run(path(30,0,10,0)),"Moving away"),"Outbound motion");
        check(state(run(path(8,0,0,0)),"Slow movement"),"Stationary echo");
        check(state(run(path(0,20,0,-10)),"Approaching"),"North-south axis");
        check(state(run(path(0,0,10,0)),"Over the area"),"Overhead");
        check(state(run(path(-110,0,10,0)),"Passing nearby"),"Beyond the two-hour horizon");
        check(!first(run(path(-84,0,10,0))).hasOwnProperty("end"),"No end beyond the horizon");
        check(first(run(path(-20,0,10,0,1,2,3,5))).trend==="Strengthening","Growing signal");
        check(first(run(path(-20,0,10,0,5,5,4,3))).trend==="Weakening","Weakening signal");
        const fade=run(path(-20,0,10,0,6,5,3,1));
        check(state(fade,"Possible dissipation")&&!first(fade).hasOwnProperty("start"),"Rapid decay suppresses timing");
        f=path(-20,0,10,0,6,4,2,0);
        check(state(run(f),"Possible dissipation"),"Weaker then vanished");
        f=path(-20,0,10,0);f[3]=make(3,-34,14,2,6);
        check(state(run(f),"Possible turn")&&!first(run(f)).hasOwnProperty("start"),"Sudden turn");
        f=path(-24,0,10,0);f[2]=make(2,-34,10,2,6,-34,-10,2,6);
        check(state(run(f),"Unresolved"),"Ambiguous merge");
        f=path(-24,0,10,0);f[2]=null;
        check(state(run(f),"Unresolved"),"Missing middle frame");
        f[3]=null;
        check(state(run(f),"Latest scan missing"),"Missing last frame");
        f=path(-24,0,10,0);f[1]=make(2,-44,0,2,6);
        check(state(run(f),"Unresolved"),"Repeated time");
        f[3]=make(3,0,0,2,80);
        check(state(run(f),"Broad rain area"),"Broad area");
        f=path(-24,0,10,0);f[3]=make(3,0,0,2,0);
        check(state(run(f),"No trackable echo"),"Isolated noise");
        f=path(-24,0,10,0);f[3]=make(3);
        check(state(run(f),"No trackable echo"),"Blank is not a dry report");
console.log(n+" motion checks passed");

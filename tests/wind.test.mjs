// Run the Wind 1.3 reference diagnostics against the shared Android/browser source.
import '../qa/wind-diagnostics.cjs';
import '../qa/wind-smart.cjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=p=>readFileSync(p,'utf8');
const {flow,globe}=runInNewContext(src('web/public/globe.js')+'\n'+src('web/public/flow.js')+'\n;({flow:WindFlow,globe:Globe})',{atob});
test('SWD Wind uses the bundled control deck, one Earth tab and an isolated viewer',()=>{
 const js=src('web/public/wind.js'),java=src('phone/app/WindActivity.java'),html=src('web/shell.html');
 assert.doesNotMatch(js+java,/tmd/i);
 assert.equal((html.match(/data-tab="earth"/g)||[]).length,1);
 assert.match(src('phone/app/AndroidManifest.xml'),/name="\.WindActivity" android:exported="false"/);
 assert.doesNotMatch(java,/addJavascriptInterface|createWebMessageChannel/);
 assert.match(java,/site\/wind-atlas\.json/);
 assert.match(java,/site\/wind\.js/);
 assert.equal(JSON.parse(src('web/public/wind-atlas.json')).towns.length,31979);
 assert.equal(typeof globe.lens,'function');
});
test('Wind vectors follow the camera orientation and wrap around the meridian',()=>{
 const [dx,dy]=flow.project({lat:0,lon:70},70,0,8,3);
 assert.deepEqual([dx,dy],[8,-3]);
 const data=new Float32Array(720*361).fill(5);
 data[180*720+719]=3;
 assert.equal(flow.sample(data,-.25,0),4);
 assert.equal(flow.sample(data,359.75,0),4);
});
test('Wind decoder rejects stale, wrong-level and incomplete snapshots',()=>{
 const c={stamp:1000,level:700},key='w700';
 const blob=Buffer.alloc(720*361*4);
 blob.writeInt16LE(-135,0);blob.writeInt16LE(91,720*361*2);
 const grid={stamp:c.stamp,schema:1,key,data:blob.toString('base64')};
 const wind=flow.decode(grid,c,key);
 assert.equal(wind.u[0],-13.5);assert.ok(Math.abs(wind.v[0]-9.1)<1e-5);
 assert.throws(()=>flow.decode(grid,{stamp:2000},key));
 assert.throws(()=>flow.decode(grid,c,'w850'));
 assert.throws(()=>flow.decode({...grid,data:''},c,key));
});

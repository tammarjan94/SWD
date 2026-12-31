// Package the existing browser client and shared forecast code without a ChatGPT hosting binding.
import { readFileSync as read, writeFileSync as write, mkdirSync, rmSync, copyFileSync as copy, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import QRCode from 'qrcode';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const out = '.swd-build', site = out+'/site', work = out+'/private';
const txt=p=>read(p,'utf8');
const json=p=>JSON.parse(txt(p));
const hash=b=>createHash('sha256').update(b).digest('hex');
const rootURL=new URL(process.env.SWD_URL||'https://tammarjan94.github.io/SWD/');
assert.ok(rootURL.protocol==='https:' || ['localhost','127.0.0.1'].includes(rootURL.hostname));
assert.ok(!rootURL.username && !rootURL.password && /^\/(?:[a-zA-Z0-9_-]+\/)?$/.test(rootURL.pathname) && !rootURL.search && !rootURL.hash);
const origin=rootURL.href, base=rootURL.pathname;
const relay=stripTypeScriptTypes(txt('web/app/net/[endpoint]/route.ts'));
const selector=relay.slice(0,relay.indexOf('const fail=')).replace('export function target','function target');
assert.ok(selector.includes('function target(')&&!selector.includes('async function GET'));
const scoped=s=>s.replace(/(["'])\/(?=SWD-3\.0\.0\.apk|TMD-2\.9\.6\.apk|favicon\.svg|swd-192\.png|manifest\.webmanifest|TMD-QR\.png|annual\.(csv|html)|swd-release\.json|tmdsw\.js)/g,'$1'+base);
const overlay='ops/hosted/web';
rmSync(out,{recursive:true,force:true});
for(const p of [site,work+'/scripts',work+'/worker/reviewed',work+'/public']) mkdirSync(p,{recursive:true});
for(const file of readdirSync('web/public',{withFileTypes:true})){
  if(!file.isFile()||!(/^[a-z0-9._-]+\.(css|js|svg|json|webmanifest|png|tsv|csv|html)$/i.test(file.name)||file.name==='TMD-2.9.6.apk'))continue;
  if(['TMD-QR.png','bulletin.json','tmdsw.js'].includes(file.name))continue;
  copy('web/public/'+file.name,site+'/'+file.name);
}
assert.equal(hash(read(site+'/TMD-2.9.6.apk')),'27d9d67ba2d8a0f09b287ffdf75cce20f80b599f5b36467f7567a0a12dc74f8b');
const manifest=json(site+'/manifest.webmanifest');
manifest.id=manifest.scope=manifest.start_url=base;
for(const shortcut of manifest.shortcuts)shortcut.url=base+shortcut.url.slice(1);
const icon=txt(site+'/favicon.svg').replace(/<svg[^>]*>/,'<svg width="512" height="512" viewBox="-2 -2 98 98" xmlns="http://www.w3.org/2000/svg"><rect x="-2" y="-2" width="98" height="98" fill="#f4f8fb"/>');
manifest.icons=[192,512].map(n=>{
  const name='/swd-'+n+'.png';
  write(site+name,new Resvg(icon,{fitTo:{mode:'width',value:n}}).render().asPng());
  return {src:base+name.slice(1),sizes:n+'x'+n,type:'image/png',purpose:'any'};
});
write(site+'/manifest.webmanifest',JSON.stringify(manifest)+'\n');
await QRCode.toFile(site+'/TMD-QR.png',origin,{errorCorrectionLevel:'M',margin:4,scale:12,color:{dark:'#103445',light:'#ffffff'}});
function replace(text,from,to){
 const replaced=text.replace(from,to);
 assert.notEqual(replaced,text,'Client markup changed. Recheck the installation integration.');
 return replaced;
}
let js=replace(txt(site+'/web.js'),/const appUrl='https:\/\/[^']+';/,'const appUrl='+JSON.stringify(origin)+';');
js=replace(js,/ const direct=\{[\s\S]*?(?= \/\/ Share only)/,()=>selector+'\n'+txt('deploy/pages-client.js').replace('__SWD_PATH__',JSON.stringify(base)));
js=replace(js,"x==='now'?'/':'/#'+x","x==='now'?here:here+'#'+x");
js=replace(js,"register('/tmdsw.js')","register('/tmdsw.js',{updateViaCache:'none'})");
write(site+'/web.js',scoped(js));
write(site+'/records.js',scoped(txt(site+'/records.js')));
write(site+'/main.js',replace(txt(site+'/main.js'),'Weather requests send the selected coordinates to data providers, directly or through the SWD server.','This version contacts weather services directly. GitHub hosts the site and the shared rainfall archive.').replace('Android widgets and background checks use the Android app.',''));
let panels=txt(site+'/panels.js')
 .replace('Download Android app<small>Legacy TMD 2.9.6 · APK · 4.5 MB','Legacy TMD 2.9.6<small>Older Android APK · 4.5 MB')
 .replace('The Android version also checks in the background.','')
 .replace('Android widgets are available in the APK.','');
const android='<a class="getandroid swd-apk" href="/SWD-3.0.0.apk" download="SWD-3.0.0.apk"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span>Download SWD for Android<small>APK 3.0.0 · Automatic updates from GitHub</small></span></a>';
const install='<button type="button" data-install-swd class="getandroid install-swd"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="2" width="13" height="20" rx="3"/><path d="M12 6v8m-3-3 3 3 3-3m-4 7h2"/></svg><span>Install SWD Weather<small>Home screen app · Automatic updates</small></span></button>';
write(site+'/panels.js',scoped(replace(panels,'<a class="getandroid" href="/TMD-2.9.6.apk"',install+android+'<a class="getandroid" href="/TMD-2.9.6.apk"')));
write(site+'/web.css',txt(site+'/web.css')+'\n.install-swd{width:100%;border:0;text-align:left;cursor:pointer}.install-swd small,.swd-apk small{display:block}.swd-apk{background:var(--accent);color:var(--bg)}.swd-apk small{color:inherit}.swd-apk:hover{color:var(--accent)}.installed-swd [data-install-swd]{display:none}\n');
write(site+'/install.js',scoped(txt('deploy/install.js')));
let html=replace(txt('web/shell.html'),'<script defer src="web.js">','<script defer src="install.js"></script>\n<script defer src="web.js">');
html=replace(html,'<meta name="theme-color"','<meta name="swd-release" content="__SWD_BUILD__">\n<link rel="apple-touch-icon" href="/swd-192.png">\n<meta name="theme-color"');
html=replace(html,/<a href="\/TMD-2\.9\.6\.apk"[^>]*class="apk">([\s\S]*?)<\/a>/,'<button class="apk" type="button" data-install-swd aria-label="Install SWD Weather" title="Install SWD Weather">$1</button>');
html=html.replace("<span>APK</span>","<span>Install</span>");
html=scoped(html).replace('https://tilecache.rainviewer.com;', 'https://tilecache.rainviewer.com https://www.ncei.noaa.gov https://www.metoc.navy.mil https://dss.imd.gov.in;');
const sw=txt('deploy/sw.js').replace('__SWD_PATH__',JSON.stringify(base));
const names=readdirSync(site).sort();
const version=hash([html,sw,...names.map(n=>n+':'+hash(read(site+'/'+n)))].join('\n')).slice(0,24);
const offline=[base,...names.filter(n=>/\.(js|css|svg|webmanifest)$/.test(n)||/^swd-\d+.png$/.test(n)||['august-status.json','wind-atlas.json','earth.json','issued.json','sindh.json','zones.json','annual.json','frozen.json','verification.json'].includes(n)).map(n=>base+n)];
// The native installer is independent of the web version and is never precached.
const installer='SWD-3.0.0.apk';
const apkPath='phone/release/'+installer;
assert.equal(hash(read(apkPath)),txt('phone/release/SHA256SUMS').split(' ')[0]);
copy(apkPath,site+'/'+installer);
write(site+'/index.html',html.replace('__SWD_BUILD__',version));
write(site+'/swd-release.json',JSON.stringify({version,commit:process.env.SWD_COMMIT||process.env.GITHUB_SHA||null})+'\n');
write(site+'/tmdsw.js',sw.replace('__SWD_BUILD__',version).replace('__SWD_FILES__',JSON.stringify(offline)));

// Server-only output. Import the same region, geometry, validation and model functions as the live release.
for(const f of ['sindh.json','annual.json','zones.json','frozen.json','issued.json','frozen.js','region.js','issues.js'])copy('web/public/'+f,work+'/public/'+f);
copy(overlay+'/worker/seed.json',work+'/worker/seed.json');
copy(overlay+'/scripts/swd-core.mjs',work+'/scripts/swd-core.mjs');
for(const f of readdirSync(overlay+'/worker/reviewed')) {
 if(/^20\d\d-(december|may)\.json$/.test(f))copy(overlay+'/worker/reviewed/'+f,work+'/worker/reviewed/'+f);
}
const {source}=await import('../'+work+'/scripts/swd-core.mjs');
write(work+'/model.mjs',source()+'\n');
write(work+'/relay.mjs',relay);
// A preview starts with the published seed. The collector emits the full archive before deployment.
copy(work+'/worker/seed.json',site+'/bulletin.json');
mkdirSync(site+'/data');
copy('android/region/checks/NMME.prate.202612.ENSMEAN.anom.nc',site+'/data/NMME.prate.202612.nc');
console.log('SWD Weather',version,'for',origin,'|',names.length,'public assets');

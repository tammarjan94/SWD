/* Verbatim extraction of the live pipeline. Source HTML stays outside TMD. */
const fs = require('fs'), path = require('path'), assert=require('assert'), crypto=require('crypto');
const html=fs.readFileSync(process.argv[2],'utf8');
assert.strictEqual(crypto.createHash('sha256').update(html).digest('hex'),'f6202a62bd3059efdeda7c3f1b579ad3d688d5bfb380f0d9788a9d1cf1e5872a');
const lines=['',...html.split('\n')];
const ranges=[[429,583],[749,864],[1051,1051],[1172,1185],[1187,1188],[1305,1315],[1324,1325],[1724,1745],[1845,1953],[1959,2060],[2068,2255],[2267,2629],[2642,2669],[2720,2721],[2725,2728],[2779,2962],[2964,2964],[2969,2991]];
const out=ranges.map(([a,b])=>lines.slice(a,b+1).join('\n')).join('\n')+'\n';
const file=path.join(__dirname,'../app/assets/engine.js');
if(process.argv[3]=='--write') fs.writeFileSync(file,out);
assert(fs.readFileSync(file,'utf8')===out,'Unexpected changes to 5.6');
console.log(ranges.length,'verbatim sections checked.');

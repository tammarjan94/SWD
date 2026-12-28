// Build only. Reuse the identical release functions without executing strings on the server.
import { readFileSync, readdirSync } from 'node:fs';
const read = f => readFileSync(new URL('../'+f,import.meta.url),'utf8');
const data = f => JSON.parse(read('public/'+f+'.json'));
export function source(){
  const engine = name => read('public/'+name+'.js')
    .replace(/^if\(typeof module.*$/gm,'')
    .replace("typeof Monsoon53!=='undefined'?Monsoon53:require('./frozen.js')","Monsoon53");
  const patch = data('sindh');
  const areas = data('annual').concat(data('zones').extra);
  for(const row of patch.areas) areas[row.id]=row;
  if(areas.length!==27 || areas.some((r,i)=>r.id!==i)) throw Error('Unexpected area order');
  const weights = areas.map(({weights})=>({weights}));
  const history = Object.values(data('frozen')).map(r=>Object.fromEntries(
    Object.entries(r.regions).map(([n,v])=>[n,v.X])));
  const seed = JSON.parse(read('worker/seed.json'));
  if(JSON.stringify(seed)!==JSON.stringify(data('issued'))) throw Error('Inconsistent bootstrap');
  const reviews = Object.fromEntries(readdirSync(new URL('../worker/reviewed/',import.meta.url))
    .filter(n=>/^20\d\d-(december|may)\.json$/.test(n))
    .map(n=>[n.slice(0,-5),read('worker/reviewed/'+n)]));
  return [engine('frozen'),engine('issues'),engine('region'),
    'const inputs='+JSON.stringify({weights,province:patch.province,history,seed,reviews})+';',
    'export const core = {...inputs,I:SWDIssues,grid:RegionalSeason.grid};'].join('\n');
}
export function swd(){
  return {
    name: 'swd-shared-forecast',
    resolveId(id){ if(id==='virtual:swd') return '\0virtual:swd' },
    load(id){ if(id==='\0virtual:swd') return source() }
  };
}

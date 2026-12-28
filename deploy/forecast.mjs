import { getStore } from '@netlify/blobs';
import { archive } from './store.mjs';
import { read, due, refresh, reply } from '../ops/hosted/web/worker/bulletin.mjs';
import { core, production } from '../.swd-build/private/model.mjs';

function bucket(){
  return archive(getStore({name:'swd-forecast-archive',consistency:'strong'}));
}
export async function serve(request,context,{live=production,open=bucket,now=Date.now(),retrieve}={}){
  const route=new URL(request.url).pathname;
  if (!['/bulletin.json','/bulletin-status.json'].includes(route)) return new Response(null,{status:404});
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
  const status=route==='/bulletin-status.json';
  const fallback={state:{records:core.seed.records,notes:[]},etag:null};
  let snapshot;
  try {
    if (!live) return reply(fallback,status);
    const store=open();
    snapshot=await read(store,core,now);
    if (request.method==='GET' && due(snapshot.state,now)) {
      const task=refresh(store,core,snapshot,now,retrieve);
      if (status || !context?.waitUntil) snapshot=await task;
      else context.waitUntil(task.catch(()=>console.warn('Forecast refresh failed. Previous issues retained.')));
    }
    return reply(snapshot,status);
  } catch {
    console.warn('Forecast archive temporarily unavailable.');
    return reply(snapshot??fallback,status,true);
  }
}
export async function daily(){
  if(!production)return;
  const now=Date.now(), store=bucket();
  const before=await read(store,core,now);
  const after=await refresh(store,core,before,now);
  const result=await reply(after,true).json();
  console.info('SWD archive',JSON.stringify(result));
  if(result.source!=='archive'||result.issues<before.state.records.length)throw Error('Incomplete archive verification');
  if(result.notices.some(note=>!note.endsWith('NOAA pending')||Number(result.lastCheckPKT.slice(8,10))>=6))
    throw Error('Review missing forecast inputs. Existing issues preserved.');
}

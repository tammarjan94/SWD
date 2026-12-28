import app from "vinext/server/fetch-handler";
import { env } from "cloudflare:workers";
import { core } from "virtual:swd";
import { read, due, refresh, reply } from "./bulletin.mjs";

export default {
  async fetch(request: Request, bindings: Cloudflare.Env, ctx: ExecutionContext) {
    const path = new URL(request.url).pathname;
    const status = path === '/bulletin-status.json';
    if (path !== '/bulletin.json' && !status) return app.fetch(request, bindings, ctx);
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    const now = Date.now();
    let snapshot;
    try {
      snapshot = await read(env.BUCKET, core, now);
      if (request.method === 'GET' && due(snapshot.state,now)) {
        const task = refresh(env.BUCKET,core,snapshot,now);
        if (status) snapshot = await task;
        else ctx.waitUntil(task.catch(()=>console.warn('SWD archive refresh incomplete')));
      }
      return reply(snapshot,status);
    } catch {
      console.warn('SWD archive temporarily unavailable');
      return reply(snapshot ?? {state:core.seed,etag:null},status,true);
    }
  }
};

// The same conditional-write protocol as the release Worker, backed by a site-scoped Netlify store.
import {createHash} from 'node:crypto';
const digest=data=>createHash('sha256').update(new Uint8Array(data)).digest('hex');
export function archive(store) {
  return {
    async get(key) {
      const blob=await store.getWithMetadata(key, {type:'arrayBuffer'});
      if (!blob) return null;
      if (!blob.etag) throw Error('Unversioned blob');
      return {etag:blob.etag,json:async()=>JSON.parse(new TextDecoder().decode(blob.data)),arrayBuffer:async()=>blob.data};
    },
    async put(key,data,options) {
      const condition=options.onlyIf;
      if (options.sha256 && digest(data)!==options.sha256) throw Error('Provider digest mismatch');
      if (!condition.etagMatches && condition.etagDoesNotMatch!=='*') throw Error('Conditional write required');
      const result=await store.set(key,data,condition.etagMatches ?
        {onlyIfMatch:condition.etagMatches}:{onlyIfNew:true});
      if (!result.modified) return null;
      if (result.etag) return {etag:result.etag};
      const saved=await this.get(key);
      if (!saved) throw Error('Missing archive write');
      const bytes=typeof data==='string'?new TextEncoder().encode(data):data;
      if (digest(await saved.arrayBuffer())!==digest(bytes)) throw Error('Concurrent write');
      return {etag:saved.etag};
    }
  };
}

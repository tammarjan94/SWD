import { GET } from '../../.swd-build/private/relay.mjs';
export default async request=>{
  if (request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
  return GET(request);
};
export const config={path:'/net/:endpoint'};

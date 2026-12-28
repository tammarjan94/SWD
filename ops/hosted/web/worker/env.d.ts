declare namespace Cloudflare {
  interface Env { BUCKET: R2Bucket }
}
declare module 'virtual:swd' {
  export const core: any;
}
declare module '*.html?raw' {
  const html: string;
  export default html;
}

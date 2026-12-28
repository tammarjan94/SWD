import shell from '../shell.html?raw'
export function GET(){
 return new Response(shell,{headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',
  'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'
 }})
}

'use strict';
const Art=(()=>{
 const paths={
 seasons:'M3 20h18M4 16l5-6 4 3 7-9M4 5h4M4 8h1M19 4h2v3',
 earth:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6.4 4.6-6.4 15.4 0 20 6.4-4.6 6.4-15.4 0-20Z',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.3',
 systems:'M3 12C4 5 14 2 20 7M21 12C20 19 10 22 4 17M8 12a4 4 0 1 1 8 0 4 4 0 0 1-8 0M12 12h.1',
 storm:'M20.9 7.5a10 10 0 1 1-4.6-4.4M17.5 10a6 6 0 1 1-3.4-3.6M12 12l8-9M11 12h2m-1-1v2',
 more:'M4 6h6m5 0h5M4 12h2m5 0h9M4 18h9m5 0h2M10 4v4h5V4ZM6 10v4h5v-4Zm7 6v4h5v-4Z',
 bell:'M5 10a7 7 0 0 1 14 0q0 4 2 7H3q2-3 2-7M9 20q3 4 6 0',
 expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 collapse:'M4 10h6V4m4 0v6h6m0 4h-6v6m-4 0v-6H4',

 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
 refresh:'M20 10a8.2 8.2 0 1 0-1 7M20 4v6h-6',
 close:'m6 6 12 12M6 18 18 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 now:'M2 18h20M6 15a6 6 0 0 1 12 0M12 3v3M4 7l2 2M20 7l-2 2M5 21h14',
 hours:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h.1m3.9 0h.1m3.9 0h.1M8 17.5h.1m3.9 0h.1',
 map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
 wind:'M2 8h10a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M4 16h9a3 3 0 1 1-3 3',
 drop:'M12 2C8 8 5 11 5 15a7 7 0 1 0 14 0c0-4-3-7-7-13ZM8 15q.4 3 3 3.5',
 bolt:'M14 2 4.5 14H11l-1 8 9.5-12H13Z',
 cloud:'M6 18a4.5 4.5 0 0 1-.3-9A6 6 0 0 1 17 8.5 4.8 4.8 0 1 1 18 18Z',
 rain:'M6 15a4.5 4.5 0 0 1-.3-9A6 6 0 0 1 17 6a4.6 4.6 0 1 1 1 9M9 14l-2 5m6-5-3 8m7-8-2 5',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 temp:'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 9v10',
 eye:'M1.5 12Q12 -3 22.5 12 12 27 1.5 12ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
 gauge:'M4 19a10 10 0 1 1 16 0ZM12 14l5-6M6 11l-1-1M11 7V5M5 15H4m15 0h1',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
 gps:'M12 1v4m0 14v4M1 12h4m14 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 play:'m7 4 12 8L7 20Z',pause:'M8 5v14m8-14v14',tick:'m4 12 5 5 11-11',
 star:'m12 2 3 6.4 7 .8-5 5 .9 7-5.9-3.4-5.9 3.4.9-7-5-5 7-.8Z',
 time:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M12 6v6l4 2',
 layers:'M2 8l10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 sunset:'M2 17h20M6 14a6 6 0 0 1 12 0M12 1v5m-3-3 3 3 3-3M6 21h12M3 7l1 1M21 7l-1 1',
 external:'M14 3h7v7m0-7L10 14M9 5H4v15h15v-5',
 };
 const icon=(key,n=20,fill='none')=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[key]||paths.cloud}"/></svg>`;
 const logo=`<svg width="32" height="32" viewBox="10 10 74 74" aria-hidden="true"><circle cx="64" cy="30" r="13" fill="#ffcd65"/><path fill="#eefaff" d="M20 55C9 44 15 28 30 29C34 13 59 13 63 33C80 30 87 49 74 57H56L64 44H27L21 55Z"/><path fill="#60e7d2" d="M23 48H58L53 56H43L31 78H21L33 56H18ZM55 61H65L55 78H45Z"/></svg>`;
 function condition(code,day){
  if(!ok(code))return ['Unavailable','none'];
  if(code===0)return [day?'Sunny':'Clear sky','clear'];
  if(code===1)return ['Mostly clear','part'];
  if(code===2)return ['Partly cloudy','part'];
  if(code===3)return ['Overcast','cloud'];
  if(code<50)return ['Fog','fog'];
  if(code<60)return [code>=56?'Freezing drizzle':'Drizzle','rain'];
  if(code<70)return [code>=66?'Freezing rain':code>=65?'Heavy rain':code===61?'Light rain':'Rain','rain'];
  if(code<80||code===85||code===86)return ['Snow','snow'];
  if(code<90)return ['Rain showers','rain'];
  return ['Thunderstorms','thunder'];
 }
 function glyph(type,day=true,size=36){
  const rain=['rain','watch','lightStorm','heavyStorm','thunder','weak'].includes(type),zap=/Storm|thunder|risk/.test(type),cloud=!['clear','none'].includes(type);
  if(type==='dust')return icon('wind',size);
  if(type==='none')return icon('minus',size);
  const orb=day?'<circle r="8.3" fill="#ffcb61"/><path d="M0 -11v-2M0 11v2M11 0h2M-11 0h-2M8 8l1.5 1.5M-8 -8l-1.5-1.5M-8 8l-1.5 1.5M8 -8l1.5-1.5" stroke="#ffcb61" stroke-width="2.4" stroke-linecap="round"/>':'<path d="M1 -12A12 12 0 1 0 11 6Q-3 7 1-12" fill="#d6ecff"/><path d="M7-12l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="#ffe591"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">
  ${!cloud||['part','mixed','cumulus','nearby','bypass','fade','watch'].includes(type)?`<g transform="${cloud?'translate(15 14) scale(.83)':'translate(20 20) scale(1.16)'}">${orb}</g>`:''}
  ${cloud?`<g transform="translate(0 ${rain||zap||type==='snow'||type==='fog'?-3:2})"><path fill="${rain||zap?'#b4cbe5':'#e6f5fc'}" d="M10 29a7 7 0 1 1 .8-14 10 10 0 0 1 19.4 1A6.5 6.5 0 0 1 30 29Z"/><path fill="#6d9abd" opacity=".34" d="M4 23q8 4 13 1t19-2q0 7-7 7H10q-5 0-6-6"/></g>`:''}
  ${rain?'<path d="m12 29-2 5m19-5-2 5m-7-6-3 9" stroke="#53c9ff" stroke-linecap="round" stroke-width="2.9"/>':''}
  ${zap?'<path fill="#ffd55a" stroke="#feae3e" d="M22 20 14 31h5l-1 7 8-11h-5Z"/>':''}
  ${type==='fog'?'<path stroke="#97c6e6" stroke-width="2" stroke-linecap="round" d="M7 30h26M13 35h17"/>':type==='snow'?'<path stroke="#a5e7ff" stroke-width="3.8" stroke-linecap="round" d="M12 31h0M20 35h0M28 31h0"/>':''}</svg>`;
 }
 function sky(type,day){
  const dark=!day,wet=['rain','thunder','snow'].includes(type),over=wet||['cloud','fog','none'].includes(type);
  const palette=dark?['#0b1d3c','#213c6c','#616590','#374770','#253d5c','#162e47','#0c263d','#071c2c']:over?['#22384e','#607a95','#b5cad7','#63819b','#355c75','#214960','#123448','#0c2331']:['#095280','#2698c2','#ffdc9b','#6c96a4','#337b8c','#1e5c72','#103d53','#0a2a3c'];
  const [a,b,c,d,e,f,g,h]=palette;
  const clouds=seq(over?10:type==='part'?5:2).map(i=>`<path transform="translate(${(i*181+344)%510-70} ${(i*53+98)%125}) scale(${over?1.15+(i%3)*.35:.6+(i%2)*.4})" d="M-60 0q8-5 24-4 4-8 15-6 10-20 30-9 11-1 17 9 14-5 20 5l24 5Z" fill="${wet||dark?'#b0d2fb':'#fff7e2'}" opacity="${over?.22:dark?.08:.38}"/>`).join('');
  return `<svg class="panorama" viewBox="0 0 400 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
   <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".46" stop-color="${b}"/><stop offset=".8" stop-color="${c}"/></linearGradient>
   <radialGradient id="shine"><stop stop-color="${dark?'#97cafa':'#ffefad'}" stop-opacity=".8"/><stop offset="1" stop-color="${dark?'#a1afff':'#ffeab0'}" stop-opacity="0"/></radialGradient>
   <linearGradient id="shade" x2="1" y2=".25"><stop stop-color="#071c32" stop-opacity=".56"/><stop offset=".85" stop-color="#092039" stop-opacity="0"/></linearGradient>
   <linearGradient id="river" x2="0" y2="1"><stop stop-color="${dark?'#acbdee':'#ffe5ab'}"/><stop offset="1" stop-color="${b}"/></linearGradient>
  </defs>
  <path fill="url(#sky)" d="M0 0h400v252H0Z"/>
  ${dark&&!over?seq(50).map(j=>`<circle fill="#feffff" opacity=".65" cx="${(j*83)%400}" cy="${(j*j*97)%150}" r="${.4+(j%3)*.27}"/>`).join(''):''}
  ${over?'':`<circle class="glow" cx="305" cy="85" r="121" fill="url(#shine)"/><circle cx="305" cy="85" r="46" fill="#fff" opacity=".09"/>${dark?'<path fill="#fbf4da" d="M308 55a30 30 0 1 0 24 43 30 30 0 0 1-24-43Z"/>':'<circle cx="305" cy="85" r="31" fill="#fff5bd"/><circle cx="305" cy="85" r="29" fill="#ffdc79"/>'}`}
  <g class="drifting">${clouds}</g>
  <g class="fall">${wet?seq(58).map(i=>`<path stroke="#d2eeff" opacity=".33" stroke-width="1" d="M${(i*91)%410} ${(i*73)%168}l-5 11"/>`).join(''):''}</g>
  ${type==='snow'?seq(35).map(i=>`<circle class="flake" fill="#eefbff" opacity=".84" cx="${(i*97)%408}" cy="${(i*137)%160}" r="1.5"/>`).join(''):''}
  ${type==='thunder'?'<path fill="#ffeec0" d="M322 36l-36 55h21l-25 52 46-63h-20Z"/>':''}
  <path fill="${d}" d="M0 143 46 136 79 155 111 142 152 163 188 143 201 147 223 138 255 158 293 129 303 130 333 115 349 122 358 120 400 93V252H0Z"/>
  <path fill="${e}" d="M0 141 38 154 55 151 109 169 153 156 197 178 265 153 290 155 342 128 366 135 400 119V252H0Z"/>
  <path fill="${f}" d="M0 155Q125 169 181 187L243 174Q297 171 314 161T400 139V252H0Z"/>
  <path fill="${g}" d="M0 161Q55 160 116 183T232 193Q300 197 400 156V252H0Z"/>
  <path fill="url(#river)" d="M259 188Q181 194 255 199T225 213Q156 222 242 231T214 252H100Q241 244 189 236T210 209Q292 204 240 201T259 188"/>
  <path fill="${h}" d="M0 189Q57 207 165 212L184 219 160 222 99 221 82 228 149 239 98 252H0ZM400 171Q380 188 356 187T294 205L325 211 254 222 305 231 247 252H400Z"/>
  <g fill="${h}">${[0,12,23,39,49,63,72,81,90,106,121,329,347,357,372,378,390,399].map((x,i)=>`<path transform="translate(${x} ${x<200?203+x*.13:198-(x-329)*.21}) scale(${.42+(i*7%9)*.075})" d="M0-48 9-26 5-28 13-12 8-14 15 0H2V8H-2V0H-15L-8-14-13-12-5-28-9-26Z"/>`).join('')}</g>
  ${!over&&!dark?'<path d="M232 106q5-4 10 1 3-7 9-6M253 117q4-3 8 1 2-6 8-5M224 94q4-2 7 1 2-5 6-5" fill="none" stroke="#174767" stroke-linecap="round" stroke-width="1.6"/>':''}
  <path fill="url(#shade)" d="M0 0h400v252H0Z"/>
  </svg>`
 }
 return {icon,glyph,condition,sky,logo};
})();

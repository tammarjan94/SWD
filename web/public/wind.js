// SWD Wind 1.3. One control deck, atlas and diagnostic engine for both renderers.
// Only the separate native WindActivity attaches the controls to the hosted globe.
(() => {
  'use strict';
  if(typeof document==='undefined')return mount(null);
  if(window.location.origin==='https://earth.nullschool.net')return mount(null);
  window.SWDWind=Object.freeze({mount});
  function mount(local){
  if(typeof document==='undefined'){
    self.onmessage=e=>{
      if(self.location.search==='?shade'){
        const out=smartMath().raster(...e.data);postMessage(out,[out.pixels.buffer]);
      }else{
        const out=weatherEngine().analyse(...e.data);delete out.vector;
        postMessage(out,[out.u.buffer,out.v.buffer]);
      }
    };
    return;
  }
  const location=local?.route||window.location;
  const bridge=local||window;
  const find=s=>local?null:document.querySelector(s);
  const orig = key => find('button[data-name="' + key + '"]');
  const menu = find('#menu');
  if(!local){
    if(document.getElementById('wind-deck'))return 2;
    if(!menu||!orig('toggle-animation')||!find('#main-display'))return 0;
  }
  const host = document.createElement('div');
  host.id = 'wind-deck';
  const root = host.attachShadow({mode:'open'});
  const $ = id => root.getElementById(id);
  const paths = {
    verify:'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5zM8 11l3 3 5-6',
    smart:'M10 3 7.9 9 2 11l5.9 2.1L10 19l2.1-5.9L18 11l-5.9-2zM19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5',
    trace:'M3 18c5-10 10 2 15-12m-5 2 6-4 1 7M6 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
    profile:'M4 4v16h17M7 14l4-5 4 3 5-7',
    find:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5',
    pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    map:'m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2V5zM9 3v15m6-12v15',
    flag:'M5 22V4c5-5 9 5 15 0v11c-6 5-10-5-15 0',
    sea:'M2 7q3-3 6 0t6 0t7 0M2 12q3-3 6 0t6 0t7 0M2 17q3-3 6 0t6 0t7 0',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.3',
    text:'M4 5h16m-8 0v14m-4 0h8',
    calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2',
    wind:'M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-2.9-3.7M5 16h9a3 3 0 1 1-3 3',
    layers:'M12 3 2 8l10 5 10-5-10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
    grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
    menu:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    pause:'M8 6v12M16 6v12', play:'M7 4.5 19 12 7 19.5Z',
    next:'m9 6 6 6-6 6', prev:'m15 6-6 6 6 6', close:'m6 6 12 12M6 18 18 6',
    plus:'M5 12h14M12 5v14',minus:'M5 12h14',
    center:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5m-9 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    expand:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
    restore:'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
    check:'m5 12 4 4 10-10', hd:'M2 5h20v14H2zM6 9v6m4-6v6m-4-3h4m4-3h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2V9z',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-5.5 5-5.5 15 0 20 5.5-5 5.5-15 0-20',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    reset:'M4 5v6h6M4 11a8 8 0 1 1 1 6',external:'M13 4h7v7M20 4 10 14M9 5H4v15h15v-5',
    down:'m6 9 6 6 6-6',temp:'M9 14V5a3 3 0 0 1 6 0v9a4.8 4.8 0 1 1-6 0M12 10v7',
    drop:'M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12zM9 14a3 3 0 0 0 3 3',
    rain:'M6 15a4 4 0 0 1-1-8 7 7 0 0 1 13 1 3.5 3.5 0 0 1 0 7M9 14l-2 5m6-4-2 6m6-6-2 4',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    bolt:'M13 2 4 14h7l-1 8L20 9h-8z',
    cloud:'M7 18a5 5 0 0 1-1-10 6.5 6.5 0 0 1 12 2 4 4 0 0 1 0 8z',
    gauge:'M4 18a10 10 0 1 1 16 0zM12 14l4-6',off:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M5 5l14 14'
  };
  const icon = n => '<svg viewBox="0 0 24 24" aria-hidden="true" class="i-'+n+'"><path d="'+paths[n]+'"/></svg>';
  const btn = (id,label,body) => '<button id="'+id+'" type="button" aria-label="'+label+'">'+body+'</button>';
  const section = document.createElement('style');
  // Hide the site's toolbar, settings, and popups. The original weather renderer stays interactive.
  section.textContent = `
    html.swd-ui main > .earth-bar,html.swd-ui main > .cta-bar,html.swd-ui .stack,
    html.swd-ui main > .modal,html.swd-ui .infobar-container,html.swd-ui [role=tooltip]{
      visibility:hidden!important;pointer-events:none!important;opacity:0!important
    }
    html.swd-ui .stack *,html.swd-ui main > .modal *,html.swd-ui .cta-bar *,html.swd-ui .earth-bar *{pointer-events:none!important}
  `;
  root.innerHTML = `<style>
    :host{all:initial; position:fixed;inset:0;pointer-events:none;z-index:41;font:14px/1.25 system-ui,sans-serif;color:#f1f8ff;direction:ltr;--a:#7ef8da;--bd:1px solid #d2f6ff30;--pad:14px;--ink:rgba(6,21,34,.93);-webkit-text-size-adjust:100%}
    *,*:before,*:after{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
    [hidden]{display:none!important}button,a{font:inherit;cursor:pointer;touch-action:manipulation;color:inherit;border:0;background:none;padding:0;text-decoration:none;min-height:44px;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:13px;pointer-events:auto;transition:background .14s}
    button:active,a:active{background:#94ffec33}button:disabled{opacity:.42}button:focus-visible,a:focus-visible{outline:2px solid var(--a);outline-offset:-2px}
    svg{display:block;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round;flex:none}
    .glass{background:var(--ink);box-shadow:0 5px 20px #0003;border:var(--bd);pointer-events:auto}
    #brand,#focus,#zoom,#dock,#panel{position:absolute}
    #brand{left:var(--pad);top:var(--pad);border-radius:24px;padding:0 14px 0 10px;gap:8px;letter-spacing:-.3px;font-size:15px;font-weight:650}
    #brand svg{color:var(--a);width:25px;height:25px}
    #brand span{text-align:left;font-size:14px;line-height:1.18}
    #brand small{display:block;color:#b7d1e1;font-size:10px;letter-spacing:.1px;font-weight:450;margin-top:1px}
    #brand .i-down{width:15px;color:#c5d8e5}
    #focus{right:var(--pad);top:var(--pad);width:44px;border-radius:50%}
    #zoom{right:var(--pad);bottom:160px;border-radius:24px;overflow:hidden}
    #zoom button{width:44px;border-radius:0;position:relative}
    #zoom button+button:before{content:'';height:1px;background:#d8eeff26;position:absolute;left:10px;right:10px;top:0}
    #zoom #home{color:var(--a)}
    #dock,#panel{width:calc(100% - var(--pad)*2);max-width:460px;left:50%;transform:translateX(-50%);bottom:var(--pad);border-radius:24px}
    #dock{padding:9px 10px 5px}
    .timeline{display:grid;grid-template-columns:46px 44px 1fr 44px 52px;align-items:center;padding:0 2px 9px;gap:1px}
    #motion{border-radius:50%;width:44px;color:#082430;background:var(--a)}
    #motion:active{background:#39dcbd}.i-pause{stroke-width:4.2}.i-play{fill:currentColor}
    #when{flex-direction:column;gap:2px;font-variant-numeric:tabular-nums}
    #when span{font-size:15px;font-weight:620;white-space:nowrap}#when small{color:#adc4d4;font-size:12px}
    #now{font-weight:650;font-size:13px;position:relative;isolation:isolate}
    #now:before{content:'';position:absolute;z-index:-1;inset:5px 0;background:#54748650;border-radius:17px}
    #now[aria-pressed=true]{color:var(--a)}#now[aria-pressed=true]:before{background:#63ffd31e}
    .actions{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #bed8f424;padding-top:5px}
    .actions button{flex-direction:column;gap:4px;min-width:0;height:56px;font-size:12px;font-weight:550;letter-spacing:.05px}
    .actions span{width:100%;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .actions svg{color:#bdd5e8}.actions button[aria-pressed=true]{background:#50edce1a}
    .actions button[aria-pressed=true],.actions button[aria-pressed=true] svg,.actions #overlay svg{color:var(--a)}
    #shade{position:absolute;inset:0;background:#02101c59;pointer-events:auto}
    #panel{padding:12px 14px 15px;background:#091c2c;display:flex;flex-direction:column;max-height:calc(100% - 2 * var(--pad));overflow:hidden}
    #heading{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px 3px}
    h2{margin:0;font-size:20px;letter-spacing:-.45px;font-weight:640}
    #dismiss{width:44px;background:#bed2e412;border-radius:50%}
    #choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
    .choice{min-height:51px;justify-content:flex-start;font-size:13px;font-weight:520;text-align:left;padding:8px 10px;gap:8px;background:#142d41;border:1px solid transparent;line-height:1.25}
    .choice:active{background:#25495f}.choice>svg{width:19px;color:#b2cadd}
    .choice[aria-pressed=true]{background:#123f42;border-color:#7ef8da80;color:var(--a)}
    .choice[aria-pressed=true] svg{color:var(--a)}
    .choice>.i-check{margin-left:auto;width:17px}
    .wide{grid-column:1/-1}.wide em{font-size:12px;color:var(--a);margin-left:auto;font-style:normal}
    .source{display:flex;align-items:center;justify-content:center;gap:6px;color:#b6ccdb;font-size:12px}
    .source svg{width:14px}.source b{font-weight:600;color:#e3f3ff}
    #toast{position:absolute;top:78px;left:50%;transform:translateX(-50%);padding:10px 15px;max-width:90%;width:max-content;text-align:center;border-radius:12px;font-size:13px;background:#071624}
    @media(max-width:365px){:host{--pad:9px}.timeline{grid-template-columns:44px 40px 1fr 40px 45px;gap:0;padding-left:0;padding-right:0}#when span{font-size:13px}#when small{font-size:11px}.choice{font-size:12px;padding:7px;gap:5px}#panel{padding:10px}#zoom{bottom:151px}}
    @media(max-height:510px){:host{--pad:8px}#zoom{bottom:84px}#dock{display:flex;align-items:center;max-width:710px;padding:4px 6px;border-radius:19px}.timeline{flex:1;grid-template-columns:44px 40px 1fr 40px 46px;padding:0 6px 0 0}.actions{padding:0 0 0 6px;flex:1;border:0;border-left:1px solid #bed8f424}.actions button{height:50px;font-size:11px}#when span{font-size:13px}#when small{font-size:11px}#panel{max-width:540px}.choice{min-height:44px}#heading{margin-bottom:6px}}
    @media(max-height:510px) and (max-width:545px){.actions span{display:none}.actions{flex:0 1 35%}#now{display:none}.timeline{grid-template-columns:44px 40px 1fr 40px}}
    @media(max-height:280px){#zoom{display:none}}
    :host{overflow:hidden}
    #choices .apply svg{color:inherit}
    #geo{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .09s linear}
    #brand{padding:0 13px;gap:9px;background:#061827f5}
    #brand .word{font-size:15px;letter-spacing:.9px;color:#f3fafb;font-weight:800}
    #brand .searchtext{font-weight:480;font-size:13px;letter-spacing:0;color:#c6d9e8}
    #brand .i-find{width:16px;color:#b3cddb;margin-left:0}
    #brand .word{padding-right:10px;border-right:1px solid #91b6ca59}
    #info{position:absolute;left:50%;transform:translateX(-50%);bottom:157px;max-width:420px;width:calc(100% - 2 * var(--pad));border-radius:20px;padding:12px 14px;display:grid;gap:3px;background:#081d2ef7}
    #info header{display:flex;align-items:center;justify-content:space-between;gap:8px}
    #cityName{font-size:15px;font-weight:640;color:var(--a);overflow-wrap:anywhere}
    #coords{font-size:12px;color:#c0d7e5}
    #cross{background:#bad1e410;width:43px;flex:none;min-height:41px;border-radius:20px}
    #readings{display:flex;gap:5px;flex-wrap:wrap}
    #readings button{background:#142f43;color:#fff;min-height:36px;padding:6px 9px;gap:6px;font-weight:520;font-size:13px}
    #readings small{font-size:12px;color:#bad4e6}
    #readings button:active{background:#21556b}
    #info.tight{bottom:var(--pad)}
    #notice{position:absolute;top:69px;left:50%;transform:translateX(-50%);padding:7px 10px;font-size:12px;line-height:1.3;border-radius:12px;width:max-content;max-width:90%;display:flex;align-items:center;gap:9px}
    #notice.error{background:#431e20f5}
    #retryData{min-height:33px;color:var(--a);padding:0 8px;background:#ffffff15}
    #choices .group{grid-column:1/-1;font-weight:600;letter-spacing:.6px;font-size:11px;text-transform:uppercase;color:#9ab7c9;padding:10px 3px 2px}
    #choices .note{grid-column:1/-1;color:#b5d2e3;line-height:1.5;padding:6px 3px 1px;font-size:12px}
    #choices .note strong{color:#eff8ff}
    .switch{margin-left:auto;position:relative;width:36px;height:22px;border-radius:11px;background:#536d7d;transition:background .2s}
    .switch:after{content:'';position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#f6ffff;transition:transform .14s}
    [aria-pressed="true"] .switch{background:var(--a)}
    [aria-pressed="true"] .switch:after{background:#102639;transform:translateX(14px)}
    #searchbox{display:flex;align-items:center;gap:10px;background:#142f43;border:1px solid #7ef8da70;border-radius:16px;padding:0 12px;margin-bottom:10px}
    #query{font:16px system-ui;background:transparent;border:none;height:48px;min-width:0;flex:1;color:white;outline:0;user-select:text;-webkit-user-select:text;pointer-events:auto}
    #query::placeholder{color:#9eb7c8}
    #panel.searching{top:var(--pad);bottom:auto}
    #choices .match{display:flex;align-items:center;gap:10px;text-align:left;justify-content:flex-start;padding:7px 10px;background:#132d40;min-height:52px}
    .match span{display:flex;flex-direction:column;gap:2px;overflow-wrap:anywhere}
    .match small{font-size:11px;color:#abc6d7}
    .match .i-next{margin-left:auto}
    .match .i-pin{color:var(--a);width:19px}
    #choices input,#choices select{min-width:0;width:100%;appearance:auto;background:#152e41;border:1px solid #d4e7f124;min-height:47px;border-radius:11px;padding:6px;font:16px system-ui;color:#effbff;pointer-events:auto}
    .picker{display:flex;flex-direction:column;gap:6px;padding:3px;color:#b2cddf;font-size:13px;font-weight:550}
    #choices .apply{background:var(--a);color:#08252e;font-weight:700;margin-top:9px;min-height:48px}
    @media(max-height:510px){#info{bottom:78px;left:var(--pad);transform:none;width:min(390px,76vw);padding:8px 12px}#notice{top:8px;max-width:39%;left:58%}#zoom{bottom:90px}.choice{font-size:12px}}
    @media(max-width:365px){#info{bottom:148px;padding:9px 11px}#cross{min-height:36px}#brand{gap:7px}}
    @media(max-height:360px){#info{bottom:74px;max-height:calc(100% - 146px);overflow:auto}#panel{padding-top:7px}#searchbox{margin-bottom:6px}#query{height:39px}}
    :host{--wxTop:calc(var(--pad) + 53px)}
    .frame,#hits{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    :host(.moving) .frame,:host(.moving) #hits{visibility:hidden}
    .wxHit{position:absolute;transform:translate(-50%,-50%);min-height:36px;width:36px;border-radius:100%}
    #wxBar,#wxStatus{position:absolute;top:var(--wxTop);left:50%;transform:translateX(-50%);border-radius:26px;display:flex;align-items:center}
    #wxBar{width:calc(100% - 2 * var(--pad));max-width:390px;padding:3px;background:#061827f5;gap:2px}
    #wxBar button{min-height:38px;flex:1;gap:5px;border-radius:21px;font-size:12.5px;font-weight:620;white-space:nowrap}
    #wxBar button[aria-pressed=true]{background:#7ef8da;color:#072432}
    #wxBar svg{width:18px;height:18px;color:#8cf6df}
    #wxBar [aria-pressed=true] svg{color:inherit}
    #wxBar #satellite{flex:1.19}
    #wxBar #explain{flex:.87}
    #wxStatus{color:#d8f4fb;pointer-events:none;top:calc(var(--wxTop) + 52px);padding:6px 11px;font-weight:530;font-size:11px;text-align:center;max-width:94%;width:max-content;line-height:1.3}
    #wxStatus.missing{color:#ffdb8f}
    #notice{top:calc(var(--wxTop) + 53px);left:50%;max-width:92%}
    #wxStatus:not([hidden]) ~ #notice{top:calc(var(--wxTop) + 88px)}
    #toast{top:calc(var(--wxTop) + 53px)}
    #choices #satMessage{padding:0 3px 5px;white-space:pre-line;color:#b2e9e0;font-size:13px}
    .alpha,#rainKey{display:flex;align-items:center;gap:12px;font-size:13px;padding:3px 5px}
    .alpha output{min-width:40px;text-align:right;color:var(--a)}
    #choices input[type=range]{flex:1;min-width:40px;margin:0;accent-color:var(--a);background:transparent;border:0;padding:0;touch-action:none}
    #rainKey{color:#c4dce9;font-size:12px;margin-bottom:6px}
    #rainKey i{flex:1;height:7px;border-radius:6px;background:linear-gradient(to right,#91f78d,#10a642,#ff0,#ff851d,#e12934,#91285f)}
    #rainKey.blue i{background:linear-gradient(to right,#ffffcc,#9bd9bf,#3aafc2,#227bb3,#225ea8,#102666)}
    #choices .wxCard{display:flex;align-items:center;gap:11px;justify-content:flex-start;padding:11px 12px;border-radius:14px;background:#142d41;font-size:14px;font-weight:620;text-align:left;line-height:1.3}
    #choices button.wxCard:active{background:#224660}
    .wxCard small{display:block;font-weight:450;font-size:12px;color:#bdd6e4;margin-top:3px;line-height:1.45}
    .wxCard svg{width:17px;margin-left:auto;color:#9db7c7}
    .badge{display:grid;place-items:center;height:34px;width:34px;border:2px solid currentColor;border-radius:50%;background:#071a2a;flex:none;font-size:15px;font-weight:750}
    #choices .explanation{font-size:15px;line-height:1.5;color:#eff7fd;padding:5px 5px 9px}
    @media(max-width:365px){#wxBar button{font-size:11.5px;gap:3px}#wxBar svg{width:16px}#wxStatus{font-size:10px;padding:5px 8px}}
    @media(max-width:330px){#wxBar #satellite[aria-pressed=true] svg{display:none}}
    @media(min-width:658px){:host{--wxTop:var(--pad)}#wxBar{width:min(47%,390px);left:60%}#wxStatus,#notice{left:60%}}
    #choices{grid-auto-rows:max-content;align-content:start}
    #panel[data-view=explain]{max-height:min(78%,750px)}
    #panel[data-view=detail]{background:#091c2c}
    @media(max-height:510px){#panel[data-view=explain]{max-height:calc(100% - 2 * var(--pad))}}
    .wxHit{pointer-events:none}
    #pointWind{font-size:13px;line-height:1.4;color:var(--a);padding:4px}
    #smartFrame{filter:blur(1.2px)}
    #smartStrip{position:absolute;top:calc(var(--wxTop) + 52px);display:flex;align-items:center;left:50%;max-width:calc(100% - 18px);transform:translateX(-50%);width:max-content;border-radius:20px;padding:0 4px 0 10px;background:#091c2df7}
    #wxStatus:not([hidden]) ~ #smartStrip{top:calc(var(--wxTop) + 82px)}
    #smartStrip:not([hidden]) ~ #notice{top:calc(var(--wxTop) + 136px)}
    #smartLabelBox{flex-direction:column;gap:2px;line-height:1.2;font-size:11px;padding:3px 8px}
    #smartLabel{font-size:12px;font-weight:650}
    #smartKey{color:#b0c8d8;white-space:pre}
    #smartKey b{font-weight:650}
    #smartClose,#loopPause{width:37px;min-height:39px}
    #loopPause svg{width:18px;height:18px}
    #pinCity{margin-top:3px;min-height:36px;justify-content:space-between;padding:6px 12px;border-radius:11px;background:#53dcc51e;color:var(--a);font-size:13px;font-weight:650}
    #pinCity span{font-size:19px}
    .loopChoices,.segmented{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
    .loopChoices button,.segmented button{background:#143047;font-weight:600;color:#cae5f1;font-size:13px}
    .segmented{grid-template-columns:1fr 1fr;background:#071724;border:var(--bd);padding:3px;border-radius:15px}
    .segmented button{background:none;min-height:36px;border-radius:12px}
    .segmented button[aria-pressed=true]{color:var(--a);background:#164046}
    #choices .actionCard{padding:12px;flex-direction:column;align-items:flex-start;gap:7px;min-height:87px;background:#112c40;font-size:14px;font-weight:650;position:relative}
    #choices .actionCard span,#choices .actionCard small{display:block}
    #choices .actionCard svg{color:#89e6dc;width:21px;height:21px}
    #choices .actionCard[aria-pressed=true]{background:#124249}
    #choices .actionCard small{font-weight:450;color:#b6cede;font-size:11.5px;line-height:1.28;margin-top:4px}
    #choices .actionCard>.i-check{position:absolute;right:9px;top:10px;width:16px}
    #choices .mainPlace{background:#123c44;min-height:65px;padding:11px;gap:11px;font-weight:670;font-size:15px}
    .mainPlace small,.reportLine small,.panelCard small{display:block;font-size:12px;color:#bdd6e1;font-weight:430;margin-top:4px;line-height:1.45}
    #choices .mainPlace svg{color:var(--a)}
    #choices .mainPlace .i-next{margin-left:auto}
    #choices .linkRow{padding:2px 5px;min-height:36px;background:none;justify-content:flex-start;color:var(--a);font-weight:560;font-size:13px;gap:6px}
    #choices .linkRow svg{width:16px}
    #choices .note.alt{line-height:1.5;font-size:13px;color:#c8dce9;padding:4px}
    .reportLine,.panelCard{background:#102a3e;display:block;padding:12px 13px;border-radius:14px;text-align:left;line-height:1.4;font-size:13px;overflow-wrap:anywhere}
    .reportLine{display:flex;justify-content:space-between;align-items:center;gap:7px;font-size:14px}
    .reportLine b,.panelCard b{font-weight:650}
    .panelCard strong{font-size:20px;font-weight:700;display:block;margin:3px 0}
    .reportLine .value{color:var(--a);white-space:nowrap;text-align:right;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}
    .panelCard.highlight{background:linear-gradient(115deg,#173d4a,#102a3b);border:1px solid #8be8dc39}
    .quant{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .quant div{display:flex;flex-direction:column;justify-content:center;gap:3px;padding:10px;background:#122f44;border-radius:11px;color:#b7d1e0;font-size:11.5px}
    .quant b{font-size:15px;color:#eefaff}
    .reportLine:is(button):active{background:#164547}
    #choices .smartHead{margin:0;padding:2px 4px;color:var(--a);line-height:1.4;font-size:12px;font-weight:540}
    .working{position:relative;overflow:hidden;padding:18px 14px;border-radius:13px;background:#102e42;color:#d2e6f2;font-size:13px;text-align:center}
    .working:after{content:'';position:absolute;bottom:0;height:3px;left:0;width:40%;background:var(--a);border-radius:3px;animation:busy 1.6s ease infinite}
    @keyframes busy{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}
    #choices .sectionLabel{letter-spacing:.7px;font-size:11px;color:#a1bfce;font-weight:700;margin:5px 3px 1px;text-transform:uppercase}
    .moist{color:#6df6ff}.dry{color:#ffb46d}.flux{color:#f7a4ff}.good{color:#49f4ab}.fair{color:#ffd250}.poor{color:#fe8081}
    @media(max-width:365px){#choices .actionCard{padding:9px;font-size:13px;min-height:82px}#choices .actionCard small{font-size:11px}.reportLine,.panelCard{padding:10px}.reportLine .value{font-size:12px}}
    @media(max-height:510px){#smartStrip,#wxStatus:not([hidden]) ~ #smartStrip{left:var(--pad);top:60px;transform:none}#smartStrip:not([hidden]) ~ #notice{top:calc(var(--wxTop) + 85px)}#info{max-height:49%;overflow-y:auto}}
    @media(prefers-reduced-motion:reduce){.working:after{animation:none;width:100%}}
    #pointSmart{font-size:13px;line-height:1.4;color:#cceaff;padding:3px}
    #choices .actionCard .i-verify{margin-left:0}
    .reportLine svg{width:17px}
  </style>
  <canvas id="smartFrame" class="frame" aria-hidden="true"></canvas>
  <canvas id="cloudFrame" class="frame" aria-hidden="true"></canvas>
  <canvas id="rainFrame" class="frame" aria-hidden="true"></canvas>
  <canvas id="geo" aria-hidden="true"></canvas>
  <div id="hits"></div>
  <div id="deck">
    <div id="tools">
      ${btn('brand','SWD city search',icon('wind')+'<span class="word">SWD Wind</span>'+icon('find')+'<span class="searchtext">Search city</span>')}
      <div id="wxBar" class="glass">
        ${btn('analysis','Automatic wind analysis',icon('gauge')+'Analysis')}
        ${btn('satellite','Satellite imagery',icon('cloud')+'<span id="satName">Satellite</span>')}
        ${btn('explain','Smart Analysis',icon('smart')+'Smart')}
      </div>
      <div id="wxStatus" class="glass" role="status" hidden></div>
      <div id="smartStrip" class="glass" hidden>
        <button type="button" id="smartLabelBox"><span id="smartLabel"></span><span id="smartKey"></span></button>
        <button id="loopPause" type="button" aria-label="Pause loop"></button>
        <button id="smartClose" type="button" aria-label="Stop or clear">✕</button>
      </div>
      <div id="notice" class="glass" hidden><span id="noticeText"></span>${btn('retryData','Refresh data','Retry')}</div>
      <div class="glass" id="zoom">
        ${btn('plus','Zoom in',icon('plus'))}
        ${btn('home','Recenter map',icon('center'))}
        ${btn('minus','Zoom out',icon('minus'))}
      </div>
      <div id="dock" class="glass">
        <div class="timeline">
          ${btn('motion','Pause animation',icon('pause'))}
          ${btn('prev','Previous time',icon('prev'))}
          ${btn('when','Choose date','<span id="day">SWD Wind</span><small id="hour">Loading…</small>')}
          ${btn('next','Next time',icon('next'))}
          ${btn('now','Current conditions','Now')}
        </div>
        <div class="actions">
          ${btn('overlay','Map layer',icon('wind')+'<span id="layerText">Wind</span>')}
          ${btn('height','Height',icon('layers')+'<span id="heightText">Surface</span>')}
          ${btn('map','Boundaries and place names',icon('map')+'Map')}
          ${btn('more','More controls',icon('menu')+'More')}
        </div>
      </div>
    </div>
    ${btn('focus','Hide controls',icon('expand'))}
    <div id="info" class="glass" hidden>
      <header><div><div id="cityName"></div><div id="coords"></div></div>${btn('cross','Close reading',icon('close'))}</header>
      <div id="readings"></div><div id="pointWind" hidden></div>
      <div id="pointSmart" hidden></div>
      <button id="pinCity" type="button">City impact <span>›</span></button>
    </div>
    <div id="shade" hidden></div>
    <div id="panel" class="glass" role="dialog" aria-labelledby="title" aria-modal="true" hidden>
      <div id="heading"><h2 id="title"></h2>${btn('dismiss','Close',icon('close'))}</div>
      <label id="searchbox" hidden>${icon('find')}<input id="query" type="search" autocomplete="off" placeholder="City name" aria-label="City name" spellcheck="false" enterkeyhint="search"></label>
      <div id="choices"></div>
    </div>
    <div id="toast" role="status" hidden></div>
  </div>`;
  $('brand').className = $('focus').className = 'glass';
  if(local){
    host.style.position='absolute';
    local.stage.append(host);
    const compact=document.createElement('style');
    compact.textContent=`
      #brand .word{white-space:nowrap}
      #info{max-height:55%;overflow:auto}
      #panel{overscroll-behavior:contain}
      @media(max-width:370px){#brand .searchtext{display:none}}
      @media(max-height:510px){#wxBar{left:50%;top:58px;max-width:335px;transform:translateX(-50%)}}
    `;
    root.append(compact);
  }else{
    document.head.append(section);
    document.documentElement.classList.add('swd-ui');
    document.body.append(host);
  }
  const layers = {
    currents:['Currents','sea'],primary_waves:['Wave period','sea'],significant_wave_height:['Wave height','sea'],sea_surface_temp:['Sea temp','temp'],sea_surface_temp_anomaly:['SST anomaly','temp'],
    bleaching_alert_area:['Bleaching','sun'],cosc:['Carbon monoxide','cloud'],co2sc:['Carbon dioxide','cloud'],so2smass:['Sulfur dioxide','cloud'],no2:['Nitrogen dioxide','cloud'],
    duexttau:['Dust','wind'],pm1:['PM1','cloud'],'pm2.5':['PM2.5','cloud'],pm10:['PM10','cloud'],organic_matter_aot:['Organic matter','cloud'],suexttau:['Sulfate','cloud'],aurora:['Aurora','sun'],
    wind:['Wind','wind'],temp:['Temperature','temp'],relative_humidity:['Humidity','drop'],
    precip_3hr:['Precip · 3 h','rain'],mean_sea_level_pressure:['Pressure','gauge'],
    cape:['CAPE','bolt'],total_cloud_water:['Cloud water','cloud'],total_precipitable_water:['Precipitable water','drop'],
    dew_point_temp:['Dew point','temp'],wet_bulb_temp:['Wet bulb','temp'],apparent_temp:['Feels like','temp'],
    misery_index:['Misery index','sun'],uv_index:['UV index','sun'],wind_power_density:['Wind power','bolt'],none:['No overlay','off']
  };
  const checked = el => el && (el.getAttribute('aria-pressed')==='true'||el.getAttribute('aria-checked')==='true'||el.getAttribute('aria-selected')==='true');
  const unavailable = el => !el || el.disabled || el.getAttribute('aria-disabled')==='true';
  const active = s => find(s+' button[aria-checked="true"]');
  const set = (id,t) => { if ($(id).textContent!==t) $(id).textContent=t; };
  const press = (id,v) => $(id).setAttribute('aria-pressed', String(!!v));
  const mode = () => find('[data-name=mode] [aria-selected=true]')?.dataset.name || 'air';

  const levelName = k => !k || k==='surface'?'Surface':k.replace('hPa',' hPa');
  let panel='', minimal=false, toastTimer, lastPlay=null, pending=false;
  function toast(t) {
    set('toast',t); $('toast').hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2300);
  }
  function click(el){
    if(unavailable(el)){toast('This option is unavailable for the current map.');return;}
    el.click();schedule();
  }
  const MAP_DEFAULT = local?.home||'orthographic=-290.00,17.92,783';
  const RAD = Math.PI/180;
  const prefs={borders:true,towns:true,nations:true,moreTowns:false,big:false};
  try{
    const saved=JSON.parse(localStorage.getItem('swd.display.v1')||'{}');
    for(const k in prefs) if(typeof saved[k]==='boolean')prefs[k]=saved[k];
  }catch(_) {}
  let atlas, packed=[], lastDraw='', redrawId=0, moving=false, settle=0;
  const fc=$('geo'), ctx=fc.getContext('2d');
  function sphere(lon,lat){
    const x=lon*RAD,y=lat*RAD,c=Math.cos(y);
    return [c*Math.cos(x),c*Math.sin(x),Math.sin(y)];
  }
  const normalized=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  const waters=[['Arabian Sea','',65.8,16.3],['Bay of Bengal','',88.8,14],['Indian Ocean','',75,-12],['Red Sea','',38.44,20.4],['Gulf of Aden','',48,12.35]];
  const ccNames={};
  let prepared=false;
  bridge.swdAtlasPart=(part,done)=>{
    if(prepared)return;
    packed.push(part);
    if(!done)return;
    try{
      atlas=JSON.parse(packed.join(''));packed=null;
      for(const p of atlas.countries)ccNames[p[1]]=p[0];
      for(const list of [atlas.towns,atlas.countries,waters]){
        for(const t of list){
          t.coord=sphere(t[2],t[3]);
          t.key=normalized(t[0]);
        }
      }
      atlas.edges=atlas.edges.map(path=>{
        const coords=new Float32Array(3*(path.length-1)/2);
        let x=0,y=0,j=0;
        for(let i=1;i<path.length;i+=2){
          x+=path[i];y+=path[i+1];
          const pt=sphere(x/10000,y/10000);
          coords[j++]=pt[0];coords[j++]=pt[1];coords[j++]=pt[2];
        }
        return {uncertain:path[0],coords};
      });
      prepared=true; requestDraw(true);refreshReading();refreshWeather();
      if(panel==='brand')results();
      delete bridge.swdAtlasPart;
    }catch(err){toast('Map labels could not load. Use More → Reload.');}
  };
  function camera(){
    const match=location.hash.match(/(?:^#|\/)orthographic=([-\d.]+),([-\d.]+),([\d.]+)/);
    if(!match || !Number(match[3]))return null;
    return match.slice(1).map(Number);
  }
  function point(){
    const hit=location.hash.match(/\/loc=([-\d.]+),([-\d.]+)/);
    return hit?[Number(hit[1]),Number(hit[2])]:null;
  }
  function changeView(factor,town=null){
    const parts=location.hash.slice(1).split('/').filter(z=>!z.startsWith('loc='));
    const idx=parts.findIndex(s=>s.startsWith('orthographic'));
    const [lon,lat,scale]=camera()||[-290,17.92,783];
    let view=MAP_DEFAULT;
    if(town){
      view='orthographic='+town[2].toFixed(3)+','+town[3].toFixed(3)+','+Math.max(2600,Math.min(7200,Math.round(town[4]*1.25)));
    }else if(factor){
      view='orthographic='+lon+','+lat+','+Math.max(95,Math.min(32000,Math.round(scale*factor)));
    }
    if(idx<0)parts.push(view);else parts[idx]=view;
    if(town)parts.push('loc='+town[2].toFixed(3)+','+town[3].toFixed(3));
    else if(factor&&point())parts.push('loc='+point().join(','));
    location.hash=parts.join('/');
    requestDraw(true);
  }
  function requestDraw(force=false){
    if(force)lastDraw='';
    if(!redrawId)redrawId=requestAnimationFrame(drawAtlas);
  }
  function drawAtlas(){
    redrawId=0;if(!prepared||moving||local?.closed)return;
    const cam=camera(),w=host.clientWidth,h=host.clientHeight,ratio=Math.min(devicePixelRatio||1,2.5);
    if(wx.sat&&wx.cycle)queuePictures();
    const key=[cam,w,h,ratio,minimal,$('info').hidden,point(),$('notice').hidden].join('|');
    if(key===lastDraw)return;
    lastDraw=key;
    if(fc.width!==Math.round(w*ratio)||fc.height!==Math.round(h*ratio)){
      fc.width=Math.round(w*ratio);fc.height=Math.round(h*ratio);

    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    if(!cam)return;
    const [lon,lat,r]=cam,cl=Math.cos(lon*RAD),sl=Math.sin(lon*RAD),cp=Math.cos(lat*RAD),sp=Math.sin(lat*RAD);
    const ox=w/2,oy=h/2;
    // Same orthographic camera as the URL. Cull points on the far hemisphere.
    function screen([x,y,z]){
      const along=cl*x+sl*y;
      if(cp*along+sp*z<.025)return null;
      return [ox+r*(cl*y-sl*x),oy+r*(sp*along-cp*z)];
    }
    if(prefs.borders){
      const strokes=[new Path2D(),new Path2D()];
      for(const edge of atlas.edges){
        let prev=false,px=0,py=0;
        const a=edge.coords,path=strokes[edge.uncertain];
        for(let j=0;j<a.length;j+=3){
          const x=a[j],y=a[j+1],z=a[j+2],along=cl*x+sl*y;
          if(cp*along+sp*z<0){prev=false;continue;}
          const sx=ox+r*(cl*y-sl*x),sy=oy+r*(sp*along-cp*z);
          if(prev&&!(sx< -4&&px< -4||sy< -4&&py< -4||sx>w+4&&px>w+4||sy>h+4&&py>h+4)){
            if(prev!==2)path.moveTo(px,py);
            path.lineTo(sx,sy);prev=2;
          }else prev=true;
          px=sx;py=sy;
        }
      }
      ctx.lineCap='round';ctx.lineJoin='round';
      strokes.forEach((path,i)=>{
        ctx.setLineDash(i?[4.2,4.4]:[]);
        const size=r<420?1.05:r<1300?1.5:1.85;
        ctx.strokeStyle='rgba(1,11,27,.85)';ctx.lineWidth=size+1.9;ctx.stroke(path);
        ctx.strokeStyle=i?'#ffdc8e':'rgba(248,254,255,.97)';ctx.lineWidth=size;ctx.stroke(path);
      });
      ctx.setLineDash([]);
    }
    // Exclude controls and previously placed text from label placement.
    const boxes=[],origin=host.getBoundingClientRect();
    for(const id of ['dock','brand','zoom','focus','info','notice','wxBar','wxStatus','smartStrip']){
      const b=$(id).getBoundingClientRect();
      if(b.width&&b.height)boxes.push([b.left-origin.left-4,b.top-origin.top-5,b.right-origin.left+4,b.bottom-origin.top+5]);
    }
    function free(l,t,rr,b,pad=2,allowPath=false){
      if(l<3||rr>w-3||t<3||b>h-3)return false;
      for(const q of boxes)if(!(allowPath&&q.path)&&l<q[2]+pad&&rr>q[0]-pad&&t<q[3]+pad&&b>q[1]-pad)return false;
      return true;
    }
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
    function ink(s,x,y,fg,thickness=3){
      ctx.strokeStyle='rgba(3,15,30,.96)';ctx.lineWidth=thickness;ctx.strokeText(s,x,y);
      ctx.fillStyle=fg;ctx.fillText(s,x,y);
    }
    drawSmart(screen,boxes,w,h,r);
    renderSignals(screen,boxes,free,w,h,r);
    const extra=prefs.big?2:0;
    const focus=point();
    function caption(t,water=false){
      const q=screen(t.coord);if(!q)return;
      const [x,y]=q;
      if(x<0||x>w||y<0||y>h)return;
      const txt=t[0].toUpperCase().split('').join('\u200a');
      const size=(r<500?10:11)+extra;
      ctx.font=(water?'italic 600 ':'750 ')+size+'px system-ui,sans-serif';
      const ww=ctx.measureText(txt).width/2+2,hh=size/2+3;
      if(!free(x-ww,y-hh,x+ww,y+hh,3))return;
      boxes.push([x-ww,y-hh,x+ww,y+hh]);ink(txt,x,y,water?'#acf1ff':'#ffdf95',3.7);
    }
    if(prefs.nations){
      for(const t of atlas.countries){
        if(r<([0,110,230,465,645,960,1750,2550][t[4]]||200))continue;
        caption(t);
      }
      if(r>520)for(const t of waters)caption(t,true);
    }
    if(prefs.towns){
      const maxRank=r*(prefs.moreTowns?1.85:1);
      const cap=Math.min(100,Math.ceil(w*h/(prefs.moreTowns?7000:12100)));
      let total=0;
      function place(t,selected=false){
        const pos=screen(t.coord);if(!pos)return;
        const [x,y]=pos;
        const label=t[0],major=t[4]<=550;
        const covered=!free(x-3,y-3,x+3,y+3,0,major||selected);
        const mark=covered&&(major||selected)&&wx.marks?.find(q=>q.f.kind!=="flow"&&Math.hypot(q.x-x,q.y-y)<q.rad+8);
        if(covered&&!mark)return;
        const size=(selected?14:major?12.2:11.6)+extra;
        ctx.font=(selected||major?'680 ':'590 ')+size+'px system-ui,sans-serif';
        const width=ctx.measureText(label).width+4,hh=size/2+2;
        const side=t[0]==='Karachi'||t[0]==='Gwadar'||t[0]==='Quetta'||t[0]==='Peshawar'?-1:1;
        const gap=width/2+(selected?10:6);
        const choices=[[side*gap,0],[-side*gap,0],[0,hh+7],[0,-hh-7],[side*gap,hh+3],[-side*gap,-hh-3],[side*gap,-hh-3],[-side*gap,hh+3]];
        if(mark){
          const mx=mark.x-x,my=mark.y-y,off=mark.rad+7;
          choices.unshift([mx,my+off+hh],[mx,my-off-hh],[mx+off+width/2,my],[mx-off-width/2,my]);
        }
        const wanted=wx.analysis&&(major||selected)?choices.concat(choices):choices;
        for(const [n,[dx,dy]] of wanted.entries()){
          const cx=x+dx,cy=y+dy,l=cx-width/2,rr=cx+width/2;
          if(!free(l,cy-hh,rr,cy+hh,prefs.moreTowns?1:3,n>=choices.length))continue;
          boxes.push([l,cy-hh,rr,cy+hh],[x-4,y-4,x+4,y+4]);
          if(!selected&&!covered){
            ctx.beginPath();ctx.arc(x,y,major?2.8:2.25,0,Math.PI*2);ctx.lineWidth=2.5;ctx.strokeStyle='#071629';ctx.stroke();
            ctx.fillStyle=major?'#7ef8da':'#fff';ctx.fill();
          }
          ink(label,cx,cy,selected?'#a5ffe7':'#ffffff',3.65);total++;return;
        }
      }
      const target=focus&&nearest(focus,2);
      if(target)place(target.city,true);
      for(const t of atlas.towns){
        if(t[4]>maxRank||total>=cap)break;
        if(t!==target?.city)place(t);
      }
    }
  }
  function nearest(coords,limit,rank=Infinity){
    if(!prepared||!coords)return null;
    const [x,y,z]=sphere(...coords);
    let dist=limit*limit/(6371*6371),best;
    for(const t of atlas.towns){
      if(t[4]>rank)break;
      const u=t.coord,dr=(x-u[0])**2+(y-u[1])**2+(z-u[2])**2;
      if(dr<dist){best=t;dist=dr;}
    }
    return best?{city:best,km:Math.round(Math.sqrt(dist)*6371)}:null;
  }
  // During map gestures Earth commits its new camera at the end. Hide stale positions until then.
  let grip=null;
  function beginMove(){
    moving=true;host.classList.add('moving');fc.style.opacity='0';clearTimeout(settle);
  }
  function endMove(){
    clearTimeout(settle);settle=setTimeout(()=>{
      moving=false;lastDraw='';drawAtlas();host.classList.remove('moving');fc.style.opacity='1';
    },300);
  }
  const surface=local?.surface||find('#main-display');
  if(!local){
  surface.addEventListener('touchstart',e=>{
    const t=e.touches[0];grip=t?[t.clientX,t.clientY]:null;if(e.touches.length>=2)beginMove();
  },{passive:true,capture:true});
  surface.addEventListener('touchmove',e=>{
    const t=e.touches[0];if(t&&grip&&(Math.abs(t.clientX-grip[0])+Math.abs(t.clientY-grip[1])>4))beginMove();
  },{passive:true,capture:true});
  for(const event of ['touchend','touchcancel'])window.addEventListener(event,e=>{
    if(!e.touches.length){
      if(grip&&!moving&&event==='touchend'&&e.changedTouches.length){
        const pt=e.changedTouches[0], f=findSignal(pt.clientX,pt.clientY);
        if(f&&Math.hypot(grip[0]-pt.clientX,grip[1]-pt.clientY)<8){
          if(e.cancelable)e.preventDefault();
          markerPick(f);
        }
      }
      grip=null;if(moving)endMove();
    }
  },{passive:false,capture:true});
  surface.addEventListener('wheel',()=>{beginMove();endMove();},{passive:true,capture:true});
  window.addEventListener('blur',()=>{if(moving)endMove();});
  }
  const names={air:'Air',ocean:'Ocean',chem:'Gases',particulates:'Particles',space:'Space',bio:'Biology'};
  const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const shortNames={temp:'Temp',total_precipitable_water:'TPW',total_cloud_water:'Cloud water',mean_sea_level_pressure:'MSLP',wind_power_density:'Power',misery_index:'Misery',relative_humidity:'Humidity',none:'None',cosc:'CO',co2sc:'CO₂',so2smass:'SO₂',no2:'NO₂',organic_matter_aot:'Organic',significant_wave_height:'Waves',primary_waves:'Period',precip_3hr:'Rain · 3h',sea_surface_temp_anomaly:'SST diff'};
  const sourceSpot=find('#spotlight-panel');
  const textOf=el=>el?.textContent.trim()||'';
  const fieldTime=()=>local?local.clock():textOf(find('#menu [data-name=date-field]'));
  const currentLayer=()=>local?local.layer:active('#'+mode()+'-tab-overlay')?.dataset.name||'wind';
  const readClock=()=>fieldTime().match(/(\d{4})-(\d\d)-(\d\d)\s+(.+)/);
  function close(){
    if(!panel)return;
    const old=panel;
    A.view++;
    panel='';
    if(root.activeElement)root.activeElement.blur();
    $('shade').hidden=$('panel').hidden=true;
    $('hits').inert=false;$('tools').inert=false;$('focus').inert=false;$('info').inert=false;
    $('panel').classList.remove('searching');$('searchbox').hidden=true;
    $(old)?.focus({preventScroll:true});
  }
  function hide(v){
    minimal=v;$('tools').hidden=v;local?.expand(v);
    $('info').classList.toggle('tight',v);
    $('focus').innerHTML=icon(v?'restore':'expand');
    $('focus').setAttribute('aria-label',v?'Show controls':'Hide controls');
    requestDraw(true);
  }
  function closePoint(){
    if(orig('hide-spotlight')&&!sourceSpot?.hidden)click(orig('hide-spotlight'));
    else location.hash=location.hash.split('/').filter(x=>!x.startsWith('loc=')).join('/');
  }
  function refreshReading(){
    const pin=point();
    const opened=!!(pin&&(local||sourceSpot));
    $('info').hidden=!opened;
    $('zoom').hidden=opened&&host.clientWidth<510;
    if(!opened)return;
    const near=nearest(pin,120);
    set('cityName',near?(near.km>2?near.km+' km from ':'')+near.city[0]+' · '+near.city[1]:'Selected point');
    set('coords',textOf(find('[data-name=spotlight-coords]'))||pin[1]+'°, '+pin[0]+'°');
    const reading=$('readings');
    if(local){
      const value=local.reading(...pin);
      if(reading.dataset.key!==value){
        const button=document.createElement('button');
        button.textContent=value;button.onclick=()=>{local.units();refreshReading();};
        reading.replaceChildren(button);reading.dataset.key=value;
      }
      return;
    }
    const rows=Array.from(sourceSpot.querySelectorAll('[data-name^=spotlight-]:not([hidden])')).filter(e=>e.querySelector('[data-name=product-label]'));
    const fingerprint=rows.map(e=>textOf(e)).join('|');
    if(reading.dataset.key===fingerprint)return;
    reading.replaceChildren();reading.dataset.key=fingerprint;
    for(const row of rows){
      const label=textOf(row.querySelector('[data-name=product-label]'));
      const value=textOf(row.querySelector('[aria-label]'));
      const el=row.querySelector('button');
      const units=textOf(el?.querySelector('span'));
      const item=document.createElement('button');
      const small=document.createElement('small');small.textContent=label;
      item.append(small,document.createTextNode((value||'…')+' '+units));
      item.setAttribute('aria-label',label+' '+value+' '+units+' · change units');
      item.onclick=()=>click(el);reading.append(item);
    }
    requestDraw(true);
  }
  function sync(){
    pending=false;if(local?.closed)return;
    const d=readClock();
    if(d){set('day',Number(d[3])+' '+months[Number(d[2])-1]+' '+d[1]);set('hour',d[4]);}
    else if(fieldTime()){set('day','Map time');set('hour',fieldTime());}
    const playing=local?local.playing:!!checked(orig('toggle-animation'));
    if(playing!==lastPlay){
      $('motion').innerHTML=icon(playing?'pause':'play');
      $('motion').setAttribute('aria-label',playing?'Pause animation':'Play animation');lastPlay=playing;
    }
    press('now',location.hash.startsWith('#current/'));
    let m=mode(),over=currentLayer();
    const layer=layers[over]||[names[m],'globe'];
    if($('overlay').dataset.image!==layer[1]){
      $('overlay').querySelector('svg').outerHTML=icon(layer[1]);$('overlay').dataset.image=layer[1];
    }
    set('layerText',host.clientWidth<365||layer[0].length>11?shortNames[over]||layer[0]:layer[0]);
    set('heightText',local?levelName(local.level):m==='air'?levelName(active('[data-name=z_level]')?.dataset.name):names[m]);
    $('height').setAttribute('aria-label',m==='air'?'Height':'Map mode');
    if(!local){
    for(const id of ['prev','next']){
      const src=orig('nav-'+id+'1');
      $(id).disabled=unavailable(src);
      if(src?.title) $(id).setAttribute('aria-label',src.title);
    }
    $('motion').disabled=unavailable(orig('toggle-animation'));
    }
    const status=find('[data-name=status-card]');
    const notice=find('[data-name=notice-card]');
    const fail=find('#failure_note');
    const matter=[fail,notice,status].find(e=>e&&!e.hidden&&textOf(e.querySelector('.field')||e));
    const text=local?local.notice:matter?textOf(matter.querySelector('.field')||matter):'';
    const busy=/downloading|rendering|loading|preparing|processing/i.test(text);
    $('notice').hidden=!text;
    $('notice').classList.toggle('error',!busy);
    $('retryData').hidden=busy;
    set('noticeText',busy?'Loading weather…':text.slice(0,150));
    refreshReading(); refreshWeather(); pointDescription(); pointSummary(); requestDraw();
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(sync);}}
  const box=$('choices');
  function choice(name,glyph,go,selected,wide=false,extra='',keep=false){
    const el=document.createElement('button');el.type='button';el.className='choice'+(wide?' wide':'');
    if(glyph) el.innerHTML=icon(glyph);
    const label=document.createElement('span');label.textContent=name;el.append(label);
    if(selected!==undefined){
      el.setAttribute('aria-pressed',String(!!selected));
      if(selected&&!extra)el.insertAdjacentHTML('beforeend',icon('check'));
    }
    if(extra){const note=document.createElement('em');note.textContent=extra;el.append(note);}
    el.onclick=()=>{if(!keep)close();go();};box.append(el);
    return el;
  }
  function textRow(t,group=false){
    const el=document.createElement('div');el.className=group?'group':'note';el.textContent=t;box.append(el);return el;
  }
  function toggle(name,glyph,on,update){
    let enabled=!!on;
    const el=choice(name,glyph,()=>{
      enabled=!enabled;update(enabled);el.setAttribute('aria-pressed',String(enabled));
    },undefined,true,'',true);
    const sw=document.createElement('span');sw.className='switch';el.append(sw);
    el.setAttribute('aria-pressed',String(enabled));return el;
  }
  function mapOptions(){
    for(const [name,glyph,key] of [['Country boundaries','map','borders'],['City names','pin','towns'],['Country & sea names','flag','nations'],['More cities','find','moreTowns'],['Larger text','text','big']]){
      toggle(name,glyph,prefs[key],v=>{
        prefs[key]=v;
        try{localStorage.setItem('swd.display.v1',JSON.stringify(prefs));}catch(_){}
        requestDraw(true);
      });
    }
    if(local)toggle('Grid lines','grid',local.grid,v=>local.toggle('grid',v));
    else toggle('Grid lines','grid',checked(orig('toggle-grid')),()=>click(orig('toggle-grid'))).disabled=unavailable(orig('toggle-grid'));
    textRow('Solid white lines mark country borders. Amber dashes mark disputed, indefinite or control lines. Zoom in for more cities.');
  }
  function results(){
    box.replaceChildren();
    if(!prepared){textRow('Loading cities…');return;}
    const raw=$('query').value.trim(),term=normalized(raw);
    let list=[];
    if(!term){
      textRow('Quick places',true);
      for(const name of ['Karachi','Hyderabad','Lahore','Islamabad','Peshawar','Quetta','Sukkur','Multan','Gwadar','Faisalabad','Gilgit']){
        const t=atlas.towns.find(c=>c[1]==='PK'&&c[0]===name);
        if(t)list.push(t);
      }
    }else{
      const rank=t=>(t.key===term?0:t.key.startsWith(term)?2:4)+(t[1]==='PK'?0:1);
      list=atlas.towns.filter(t=>t.key.includes(term)).sort((a,b)=>rank(a)-rank(b)||a[4]-b[4]).slice(0,32);
    }
    if(list.length===0)textRow('No matching city. Try a shorter spelling.');
    for(const t of list){
      const el=document.createElement('button');el.className='match wide';el.innerHTML=icon('pin');
      const name=document.createElement('span'),hint=document.createElement('small');
      name.textContent=t[0];hint.textContent=(ccNames[t[1]]||t[1])+' · '+Math.abs(t[3]).toFixed(2)+'°'+(t[3]<0?'S':'N')+'  '+Math.abs(t[2]).toFixed(2)+'°'+(t[2]<0?'W':'E');
      name.append(hint);el.append(name);el.insertAdjacentHTML('beforeend',icon('next'));
      el.onclick=()=>{close();changeView(0,t);};box.append(el);
    }
    box.scrollTop=0;
  }
  function calendar(){
    const d=readClock(), now=new Date();
    const utc=fieldTime().toUpperCase().includes('UTC');
    const year=d?+d[1]:now.getFullYear(),month=d?+d[2]:now.getMonth()+1,day=d?+d[3]:now.getDate();
    const hour=d?parseInt(d[4],10):now.getHours();
    const seq=(min,max)=>Array.from({length:max-min+1},(_,i)=>min+i);
    const two=n=>String(n).padStart(2,'0');
    function picker(title,options,value,format=String){
      const el=document.createElement('label');el.className='picker';el.textContent=title;
      const sel=document.createElement('select');
      for(const v of options)sel.add(new Option(format(v),String(v)));
      sel.value=value;el.append(sel);box.append(el);return sel;
    }
    const y=picker('Year',seq(2013,Math.max(now.getFullYear()+1,year)).reverse(),year);
    const m=picker('Month',seq(1,12),month,v=>months[v-1]);
    const daySel=picker('Day',seq(1,31),day,two);
    const hourSel=picker(utc?'Hour · UTC':'Hour · Local',seq(0,23),isNaN(hour)?12:hour,v=>two(v)+':00');
    function days(){
      const count=new Date(+y.value,+m.value,0).getDate();
      const val=Math.min(+daySel.value,count);
      daySel.replaceChildren();for(const n of seq(1,count))daySel.add(new Option(two(n),n));daySel.value=val;
    }
    y.onchange=m.onchange=days;days();
    textRow('Times depend on the selected weather layer. The nearest available model step may be shown.');
    const pick=choice('Show map','calendar',()=>{
      const values=[+y.value,+m.value-1,+daySel.value,+hourSel.value,0];
      const dt=utc?new Date(Date.UTC(...values)):new Date(...values);
      const stamp=[dt.getUTCFullYear(),two(dt.getUTCMonth()+1),two(dt.getUTCDate()),two(dt.getUTCHours())+'00Z'].join('/');
      location.hash=location.hash.slice(1).replace(/^(?:current|\d{4}\/\d\d\/\d\d\/\d{4}Z)/,stamp);
    },undefined,true);
    pick.classList.add('apply');
    choice('Current conditions','clock',()=>local?local.action('now'):click(orig('nav-now')),undefined,true);
  }
  function modeOptions(){
    if(local){
      choice('Air · SWD Wind','wind',()=>sheet('overlay'),true,true);
      choice('All Earth modes','external',local.external,undefined,true,'Nullschool');
      textRow('Other modes including Ocean, Particles and Space open in Earth Nullschool.');
      return;
    }
    for(const [key,label] of Object.entries(names)){
      const el=find('[data-name=mode] [data-name='+key+']');
      if(!el)continue;
      choice(label,({air:'wind',ocean:'sea',chem:'cloud',particulates:'grid',space:'sun',bio:'globe'})[key],
        ()=>click(el),checked(el)).disabled=unavailable(el);
    }
    if(mode()==='ocean'){
      textRow('Animate',true);
      for(const key of ['currents','primary_waves']){
        const el=find('[data-name=animation_type] [data-name="'+key+'"]');
        if(el)choice(key==='currents'?'Currents':'Waves','sea',()=>click(el),checked(el)).disabled=unavailable(el);
      }
    }
    if(mode()==='bio'){
      textRow('Fire locations',true);
      for(const key of ['fires','none']){
        const el=find('[data-name=annotation_type] [data-name="'+key+'"]');
        if(el)choice(key==='fires'?'Fires':'Off',key==='fires'?'sun':'off',()=>click(el),checked(el));
      }
    }
  }
  function attribution(){
    textRow('SWD Wind 1.3',true);
    textRow('Smart Analysis estimates use GFS. Point heights use Open-Meteo GFS where available, attributed under CC BY 4.0. Verification uses NASA GPM IMERG imagery, Iowa Environmental Mesonet METAR, and NOAA NCEI GSOD and ISD station metadata.');
    textRow('Opening a profile sends the selected point rounded to 0.1° and date to Open-Meteo. Verification requests use airport and map coordinates. Wind does not request GPS access.');
    if(local)textRow('The SWD globe uses NOAA GFS wind grids. A regional preview uses Open-Meteo when a full grid is missing. Only full grids are used for spatial analysis. The original Earth globe and animations are provided by Earth Nullschool, © Nullschool Technologies Inc.');
    else textRow('Independent Android viewer. The live globe and its animations are provided by Earth Nullschool, © Nullschool Technologies Inc.');
    textRow('SWD wind analysis · Experimental estimates from GFS wind and mean sea-level pressure. Markers are selected for this view. No official forecasts or warnings.');
    textRow('Cloud · Modified Meteosat imagery © EUMETSAT, NOAA GOES and JMA Himawari via NASA GIBS. Rain estimates · H SAF / EUMETSAT and NASA GPM IMERG via Worldview / GIBS.');
    textRow('Terrain · Contains modified Copernicus Climate Change Service information (ERA5, via ARCO-ERA5). Neither the European Commission nor ECMWF is responsible for use of this information.');
    const weather=textOf(find('#menu [data-name=source]'));
    if(weather)textRow('Weather data · '+weather);
    textRow('Boundaries and country labels · Natural Earth, public domain. These reference lines do not settle territorial claims.');
    textRow('City labels · GeoNames, CC BY 4.0. Filtered, simplified and ranked from the cities15000 and PK data sets. Distances to the nearest city are approximate.');
    for(const [name,url] of [['Open-Meteo','https://open-meteo.com/'],['Iowa Environmental Mesonet','https://mesonet.agron.iastate.edu/'],['NOAA NCEI','https://www.ncei.noaa.gov/'],['EUMETSAT','https://view.eumetsat.int/'],['NASA Worldview','https://worldview.earthdata.nasa.gov/'],['Natural Earth','https://www.naturalearthdata.com/'],['GeoNames','https://www.geonames.org/'],['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']]){
      const link=document.createElement('a');
      if(local){link.target='_blank';link.rel='noopener noreferrer';}
      link.className='source';link.href=url;link.innerHTML=name+icon('external');box.append(link);
    }
  }
  function more(){
    choice('Map mode','globe',()=>sheet('mode'),undefined,true,names[mode()]);
    choice('Names & borders','map',()=>sheet('map'),undefined,true);
    if(local){
      toggle('High definition','hd',local.hd,v=>local.toggle('hd',v));
      choice('Switch time zone','clock',()=>local.toggle('utc',!local.utc),undefined,true,local.utc?'UTC':'Local');
      choice('Open Earth Nullschool','external',local.external,undefined,true);
    }else{
    const hd=orig('toggle-hd');
    toggle('High definition','hd',checked(hd),()=>click(hd)).disabled=unavailable(hd);
    const tz=find('#change-tz');
    if(tz)choice('Switch time zone','clock',()=>click(tz),undefined,true,textOf(tz.querySelector('[data-tz]:not([hidden])')));
    }
    choice('Reset view','center',()=>{location.hash='current/wind/surface/level/'+MAP_DEFAULT;},undefined,true);
    choice('Reload map','reset',()=>location.reload(),undefined,true);
    choice('Map sources','info',()=>sheet('sources'),undefined,true,'SWD 1.3');
  }
  function sheet(id){
    close();panel=id;$('panel').dataset.view=id;box.replaceChildren();
    set('title',({brand:'Search city',overlay:'Map layer',height:'Wind height',more:'SWD controls',map:'Names & borders',when:'Date & time',mode:'Map mode',sources:'Map sources',satellite:'Satellite',explain:'Wind details',filters:'Map symbols',detail:'Wind feature'})[id]);
    if(smartTitles[id]){set('title',smartTitles[id]);openSmart(id);}
    else if(id==='satellite')satelliteOptions();
    else if(id==='detail')detailOptions();
    else if(id==='explain')drawReport();
    else if(id==='filters')filterOptions();
    else if(local&&id==='height'){
      for(const level of local.levels)choice(levelName(level),'layers',()=>local.setLevel(level),level===local.level);
    }else if(local&&id==='overlay'){
      for(const key of local.layers)choice(...layers[key],()=>local.setLayer(key),key===local.layer);
      choice('Map mode','globe',()=>sheet('mode'),undefined,true,'Air');
    }else if(id==='height'){
      for(const el of document.querySelectorAll('[data-name=z_level] button[data-name]')){
        choice(levelName(el.dataset.name),'layers',()=>click(el),checked(el)).disabled=unavailable(el);
      }
    }else if(id==='overlay'){
      for(const [key,[label,glyph]] of Object.entries(layers)){
        const el=find('#'+mode()+'-tab-overlay button[data-name="'+key+'"]');
        if(el)choice(label,glyph,()=>click(el),checked(el)).disabled=unavailable(el);
      }
      choice('Map mode','globe',()=>sheet('mode'),undefined,true,names[mode()]);
    }else if(id==='map')mapOptions();
    else if(id==='more')more();
    else if(id==='mode')modeOptions();
    else if(id==='sources')attribution();
    else if(id==='when')calendar();
    else if(id==='brand'){
      $('panel').classList.add('searching');$('searchbox').hidden=false;$('query').value='';results();
    }
    $('shade').hidden=$('panel').hidden=false;
    $('hits').inert=true;$('tools').inert=true;$('focus').inert=true;$('info').inert=true;
    box.scrollTop=0;$(id==='brand'?'query':'dismiss').focus({preventScroll:true});
  }
  for(const [id,key] of Object.entries({motion:'toggle-animation',prev:'nav-prev1',next:'nav-next1',now:'nav-now'})){
    $(id).onclick=()=>{if(id!=='motion'&&A.loop)stopLoop(false);if(local)local.action(id);else click(orig(key));};
  }
  for(const id of ['brand','overlay','when','map','more'])$(id).onclick=()=>{if(A.loop&&id!=='map')stopLoop(false);sheet(id);};
  $('query').oninput=results;

  $('height').onclick=()=>{if(A.loop)stopLoop(false);sheet(mode()==='air'?'height':'mode');};
  $('focus').onclick=()=>hide(!minimal);
  $('home').onclick=()=>changeView(0);
  $('plus').onclick=()=>changeView(1.35);
  $('minus').onclick=()=>changeView(1/1.35);
  $('shade').onclick=$('dismiss').onclick=close;
  $('cross').onclick=closePoint;
  $('retryData').onclick=()=>location.reload();
  bridge.windDeckBack=()=>{
    if(panel)close();
    else if(!$('info').hidden)closePoint();
    else if(minimal)hide(false);
    else return false;
    return true;
  };
  if(local){
    host.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&root.activeElement===$('query')){
        e.preventDefault();box.querySelector('button')?.click();
      }
    });
  }else{
  // Keep hardware keyboard shortcuts inside the viewer, especially during place search.
  for(const event of ['keydown','keyup','keypress'])document.addEventListener(event,e=>{
    if(e.key==='Escape'&&event==='keydown'){bridge.windDeckBack();e.stopImmediatePropagation();return;}
    if(e.target===host||panel){if(e.key==='Enter'&&event==='keydown'&&root.activeElement===$('query')){e.preventDefault();box.querySelector('button')?.click();} e.stopPropagation();}
    else if(e.key.length===1)e.stopImmediatePropagation();
  },true);
  window.addEventListener('hashchange',schedule);
  // Pans and point taps can update the URL with replaceState instead of a hashchange event.
  let recentHash=location.hash;
  setInterval(()=>{if(location.hash!==recentHash){recentHash=location.hash;schedule();}},140);
  function fitOverlay(){
    schedule();requestDraw(true);
  }
  window.addEventListener('resize',fitOverlay);
  if (window.visualViewport) window.visualViewport.addEventListener('resize',fitOverlay);
  if (window.ResizeObserver) new ResizeObserver(fitOverlay).observe(host);

  const watch=new MutationObserver(schedule);
  for(const el of [menu,sourceSpot,find('[data-name=status-card]'),find('[data-name=notice-card]'),find('#failure_note')]){
    if(el)watch.observe(el,{subtree:true,attributes:true,attributeFilter:['hidden','aria-checked','aria-disabled','aria-pressed','aria-selected','title'],childList:true,characterData:true});
  }
  for(const el of document.querySelectorAll('main > .modal,#menu')){
    const observer=new MutationObserver(()=>{
      if(el.hidden)return;
      if(el===menu)orig('earth')?.click();
      else el.querySelector('button.dialog-closer')?.click();
    });
    observer.observe(el,{attributes:true,attributeFilter:['hidden']});
  }
  }
  // SWD Wind diagnostics. Grid is 0.5 degrees, north to south, 0 to 359.5 E.
  function weatherEngine(){
    const W=720,N=W*361,D=Math.PI/180,cos=Math.cos,sin=Math.sin,abs=Math.abs;
    const wrap=x=>(x+W*3)%W;
    const dist=(a,b)=>Math.hypot(((a.lon-b.lon+540)%360-180)*cos((a.lat+b.lat)*D/2),a.lat-b.lat);
    // Early archive records are 1° GRIB-derived JSON. Regrid without adding information.
    function historical(bytes,want,stamp,level){
      const records=JSON.parse(new TextDecoder().decode(bytes));
      function load(category,number){
        const rec=records.find(({header:h})=>h.parameterCategory===category&&h.parameterNumber===number);
        const h=rec.header,d=rec.data,s=category===3;
        const ok=h.lo1===0&&h.la1===90&&h.dx===1&&h.dy===1&&h.nx===360&&h.ny===181&&h.scanMode===0&&
          Date.parse(h.refTime)+h.forecastTime*3600000===stamp&&d.length===360*181&&
          (s?h.surface1Type===101&&h.parameterUnit==='Pa':
            h.parameterUnit==='m.s-1'&&(level?h.surface1Type===100&&h.surface1Value===level*100:h.surface1Type===103&&h.surface1Value===10));
        if(!ok||d.some(v=>!Number.isFinite(v)||(s?(v<74000||v>118000):abs(v)>230)))throw Error('Legacy data mismatch');
        const grid=new Float32Array(N);
        for(let y=0;y<=360;y++)for(let x=0;x<W;x++){
          const yy=Math.floor(y/2)*360,ix=x>>1,ii=yy+ix,jj=yy+((ix+1)%360);
          const row=k=>(x&1)?.5*(d[ii+k]+d[jj+k]):d[ii+k];
          grid[y*W+x]=((y&1)?.5*(row(0)+row(360)):row(0))*(s?.01:1);
        }
        return grid;
      }
      return want==='pressure'?load(3,1):{u:load(2,2),v:load(2,3),t:stamp,level};
    }
    function oldScalar(bytes,want,stamp,level){
      const data=JSON.parse(new TextDecoder().decode(bytes)),grp=data.variables;
      const spec={rh:[/^Relative_humidity/i,/^%$/,0,110],temp:[/^Temperature/i,/^K$/,130,350],water:[/^Precipitable_water/i,/^kg[. ]m-2$/,0,150],cape:[/^Convective_available/i,/^J[. ]kg-1$/,0,30000],rain:[/^precip_accumulation_3hr/i,/^kg[. ]m-2$/,0,1500]}[want];
      const bad=()=>{throw Error('Unsupported scalar');};
      if(!spec)bad();
      let values;
      if(grp){
        const vs=Object.values(grp),v=vs.find(s=>spec[0].test(s['@variable'])),iso=vs.find(s=>s.Grib_level_type===100&&s.units==='Pa');
        if(!v||!spec[1].test(v.units)||Date.parse(grp.time.data[0])!==stamp||grp.lon.sequence.start!==0||grp.lon.sequence.delta!==1||grp.lat.sequence.start!==90||grp.lat.sequence.delta!==-1)bad();
        if(level?+iso?.data[0]!==level*100:!!iso)bad();values=v.data;
      }else{
        const r=data[0],h=r.header;
        if(!spec[0].test(h.parameterNumberName)||!spec[1].test(h.parameterUnit)||Date.parse(h.refTime)+3600000*h.forecastTime!==stamp||h.lo1!==0||h.la1!==90||h.dx!==1||h.dy!==1||h.scanMode!==0)bad();
        if(level?(h.surface1Type!==100||h.surface1Value!==level*100):h.surface1Type===100)bad();values=r.data;
      }
      if(values.length!==65160)bad();
      const grid=new Float32Array(N);
      const value=i=>Number.isFinite(values[i])&&values[i]>=spec[2]&&values[i]<=spec[3]?values[i]:NaN;
      for(let y=0;y<361;y++)for(let x=0;x<720;x++){
        const base=(y>>1)*360,ix=x>>1,i=base+ix,j=base+(ix+1)%360;
        const row=k=>(x&1)?(value(i+k)+value(j+k))*.5:value(i+k);
        grid[y*W+x]=(y&1)?(row(0)+row(360))*.5:row(0);
      }
      return grid;
    }
    function decode(bytes,want,stamp,level){
      if(bytes.byteLength&&[91,123].includes(new Uint8Array(bytes,0,1)[0])&&!['pressure','wind'].includes(want))return oldScalar(bytes,want,stamp,level);
      if(bytes.byteLength&&new Uint8Array(bytes,0,1)[0]===91)return historical(bytes,want,stamp,level);
      const reader=new DataView(bytes),n=bytes.byteLength;
      const fail=()=>{throw Error('Grid format or time mismatch');};
      if(n<180||reader.getUint32(0)!==0x68656164)fail();
      let end=8+reader.getUint32(4);
      if(end>n||end>64000)fail();
      const header=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,8,end-8)));
      const v=header.variables,t=Date.parse((v.time||v.time9).data[0]),a=v.lat.sequence,b=v.lon.sequence;
      if(!Number.isFinite(t)||t!==stamp||a.start!==90||a.delta!==-.5||b.start!==0||b.delta!==.5)fail();
      const p=v.lv_ISBL0||v.isobaric;
      if(want==='wind'&&(level?Number(p?.data[0])!==level*100:!!p))fail();
      const store=[];
      for(let off=end;off+24<n;off=end){
        if(reader.getUint32(off)!==0x7070616b)break;
        end=off+8+reader.getUint32(off+4);
        if(end>n||reader.getUint32(off+8)!==W||reader.getUint32(off+12)!==361||reader.getUint32(off+16)!==1)fail();
        const scale=10**(-reader.getFloat32(off+20)),grid=new Float32Array(N),prev=new Int32Array(W);
        let pos=off+24,run=0;
        for(let i=0;i<N;i++){
          const x=i%W;
          if(x===0)run=0;
          const octet=reader.getUint8(pos++);
          let k=octet<128?0:octet<192?1:octet<224?2:octet<240?3:4;
          const range=128>>k;
          let num=octet&(range-1);
          if(num>=range/2)num-=range;
          for(;k;k--)num=num*256+reader.getUint8(pos++);
          run+=num;
          prev[x]+=run;grid[i]=prev[x]*scale;
        }
        if(pos!==end)fail();
        store.push(grid);
      }
      function get(re,units){
        const param=Object.values(v).find(q=>re.test(q['@variable']||''));
        const values=store[param?.data?.block];
        if(!values||!units.test(param.units))fail();
        return values;
      }
      // Scalar products are screened for layer, units and valid time just like wind.
      if(want!=='pressure'&&want!=='wind'){
        const spec={
          rh:[/^Relative_humidity/i,/^%$/,0,110],
          temp:[/^Temperature_/i,/^K$/,135,345],
          cape:[/^Convective_available_potential_energy/i,/^J kg-1$/,0,30000],
          water:[/^Precipitable_water/i,/^kg m-2$/,0,150],
          rain:[/^precip_accumulation_3hr/i,/^kg m-2$/,0,1500]
        }[want];
        if(!spec)fail();
        if(want==='rh'||want==='temp'){
          if(level?Number(p?.data[0])!==level*100:!!p||!Object.keys(v).some(k=>/^lv_HTGL/.test(k)&&+v[k].data[0]===2))fail();
        }
        const grid=get(spec[0],spec[1]);
        for(let i=0;i<N;i++)if(!(grid[i]>=spec[2]&&grid[i]<=spec[3]))grid[i]=NaN;
        return grid;
      }
      if(want==='pressure'){
        const field=get(/Pressure_reduced_to_MSL|prmsl/i,/^Pa$/i);
        for(let i=0;i<N;i++){field[i]/=100;if(field[i]<740||field[i]>1180)fail();}
        return field;
      }
      const u=get(/^u-component_of_wind/i,/m s-1|m\/s/i),vv=get(/^v-component_of_wind/i,/m s-1|m\/s/i);
      for(let i=0;i<N;i++)if(abs(u[i])>230||abs(vv[i])>230)fail();
      return {u,v:vv,t,level};
    }
    function smooth(src,passes){
      const mid=new Float32Array(N),dest=new Float32Array(N);
      for(let pass=0;pass<passes;pass++){
        for(let i=0;i<N;i++){
          let x=i%W;
          mid[i]=(src[x?i-1:i+W-1]+src[i]*2+src[x===W-1?i-W+1:i+1])*.25;
        }
        for(let i=0;i<N;i++)dest[i]=(mid[i<W?i:i-W]+mid[i]*2+mid[i>=N-W?i:i+W])*.25;
        src=dest;
      }
      return dest;
    }
    const dirs=Array.from({length:16},(_,n)=>[cos(n*Math.PI/8),sin(n*Math.PI/8)]);
    function analyse(raw,pres,terrain){
      const level=raw.level,u=smooth(raw.u,3),v=smooth(raw.v,3),p=pres?smooth(pres,5):null;
      const ms=new Float32Array(N),cv=new Float32Array(N),z=new Float32Array(N),div=new Float32Array(N);
      const features=[],axes=[],bases=[];
      const height=level?44330*(1-Math.pow(level/1013.25,0.1903)):1e9;
      const valid=i=>!terrain||terrain[i]*40<height+80;
      for(let y=8;y<=352;y++){
        const phi=(90-y/2)*D,fac=1/cos(phi),metric=.015696*Math.tan(phi);
        for(let x=0,i=y*W;x<W;x++,i++){
          ms[i]=Math.hypot(u[i],v[i]);
          if(!valid(i))continue;
          const l=i+(x<2?W-2:-2),r=i+(x>=W-2?2-W:2);
          const north=i-W*2,south=i+W*2;
          if(!valid(l)||!valid(r)||!valid(north)||!valid(south))continue;
          // Horizontal spherical divergence and relative vorticity in 10^-5/s.
          div[i]=.44966*((u[r]-u[l])*fac+v[north]-v[south])-v[i]*metric;
          z[i]=.44966*((v[r]-v[l])*fac-u[north]+u[south])+u[i]*metric;
          cv[i]=phi>0?z[i]:-z[i];
        }
      }
      const loc=(x,y)=>({lon:((x/2+540)%360)-180,lat:90-y/2});
      function peak(field,i,sign,step=1){
        const center=field[i]*sign,x=i%W;
        for(let a=-step;a<=step;a++)for(let d=-step;d<=step;d++){
          const j=i+d*W+wrap(x+a)-x;
          if(j!==i&&(field[j]*sign>center||(field[j]===field[i]&&j<i)))return false;
        }
        return true;
      }
      for(let y=25;y<=335;y++){
        const lat=90-y/2,c=cos(lat*D);
        const ip=(x,y0)=>W*Math.round(y0)+wrap(Math.round(x));
        for(let x=0,i=y*W;x<W;x++,i++){
          if(!valid(i))continue;
          const d=div[i],mz=cv[i],speed=ms[i];
          if(abs(d)>1.25&&peak(div,i,Math.sign(d),3)){
            const around=(div[i-2*W]+div[i+2*W]+div[ip(x+2,y)]+div[ip(x-2,y)])/4;
            if(around*d>0&&abs(around)>.64)features.push({...loc(x,y),kind:d<0?'con':'out',score:abs(d)+abs(around)*.5,value:d});
          }
          if(speed<2.1&&peak(ms,i,-1,3)){
            const av=(ms[ip(x+4/c,y)]+ms[ip(x-4/c,y)]+ms[i+4*W]+ms[i-4*W])/4;
            if(av<3.6)features.push({...loc(x,y),kind:'weak',score:5-av,value:av});
          }
          if(speed>8.5&&peak(ms,i,1,3))features.push({...loc(x,y),kind:'flow',score:speed,value:speed});
          if(p){
            // Pressure extrema need support around a complete ring, not just a kink.
            for(const s of [1,-1])if(peak(p,i,-s,3)&&(!terrain||terrain[i]<56)){
              let sum=0,count=0,min=99;
              for(const [a,b] of dirs){
                const diff=s*(p[ip(x+6*a/c,y-6*b)]-p[i]);
                sum+=diff;min=Math.min(min,diff);if(diff>.35)count++;
              }
              if(count>=12&&sum>14&&min>-.45){
                features.push({...loc(x,y),kind:s>0?'low':'high',score:sum/16+count*.07,value:p[i],direct:true});
              }
            }
          }else if(abs(lat)>4&&abs(mz)>.28&&(peak(ms,i,-1)||peak(cv,i,Math.sign(mz),2))){
            let best=null;
            const sign=Math.sign(mz)*(lat>0?1:-1);
            for(const radius of [3,5,8,12]){
              let spin=0,energy=0,ok=0,same=0;
              for(const [a,b] of dirs){
                const j=ip(x+radius*a/c,y-radius*b);
                if(!valid(j))continue;
                const tang=sign*(a*v[j]-b*u[j]);
                spin+=tang;energy+=ms[j];if(tang>.4)same++;ok++;
              }
              if(ok<14||energy<22||same<ok*.78||spin/energy<.54||spin/ok<1.9||speed>spin/ok*.9)continue;
              const score=spin/ok*(spin/energy)**1.1+.4*abs(mz)-.48*speed;
              if(!best||score>best.score)best={...loc(x,y),kind:mz>0?'low':'high',score,value:spin/ok,rad:radius/2};
            }
            if(best)features.push(best);
          }
          // Look for a persistent, line-shaped pressure valley / maximum in cyclonic shear.
          if((x&1)||(y&1)||abs(lat)<5)continue;
          for(const s of [1,-1]){
            if(!p&&mz*s<1.45)continue;
            if(p&&terrain&&terrain[i]>56)continue;
            if(p){
              const left=ip(x-4/c,y),right=ip(x+4/c,y);
              const curve=2*(p[i+4*W]+p[i-4*W]+p[left]+p[right]-4*p[i]);
              if(s*curve<.65)continue;
            }
            let winner=null;
            for(let dir=0;dir<8;dir++){
              const [a,b]=dirs[dir],field=p||cv;
              let quality=0,count=0,support=0;
              for(let k=-3;k<=3;k++){
                const xx=x-2*b*k/c,yy=y-2*a*k;
                const j=ip(xx,yy),l=ip(xx-4*a/c,yy+4*b),r=ip(xx+4*a/c,yy-4*b);
                if(!valid(j)||!valid(r)||!valid(l))continue;
                const contrast=(p?1:-1)*s*(.5*(field[l]+field[r])-field[j]);
                const balanced=(p?1:-1)*s*(field[l]-field[j])>(p ? .16 : .28)&&(p?1:-1)*s*(field[r]-field[j])>(p ? .16 : .28);
                if(balanced&&contrast>(p ? .45 : .6)&&(p||field[j]*s>.92)){
                  quality+=contrast;count++;if(abs(k)>1)support++;
                }
              }
              if(count<5||support<2)continue;
              const score=quality/7+count*.19;
              if(!winner||winner.score<score)winner={...loc(x,y),kind:s>0?'trough':'ridge',score,value:quality/count,direct:!!p,dir};
            }
            if(winner)axes.push(winner);
          }
        }
      }
      // Suppress nearby duplicate centres and trace a continuous local axis across the candidate.
      const reduced=[];
      function keep(pool,minDist,axis=false){
        const accepted=[],buckets=Array.from({length:48},()=>[]);
        for(const f of pool.sort((a,b)=>b.score-a.score)){
          const bucket=Math.floor((f.lat+90)/minDist);
          let duplicate=false;
          for(let ix=bucket-1;ix<=bucket+1&&!duplicate;ix++){
            for(const other of buckets[ix]||[])if(dist(f,other)<Math.max(minDist,f.rad||0,other.rad||0)){duplicate=true;break;}
          }
          if(duplicate)continue;
          if(axis){
            const [a,b]=dirs[f.dir],c=cos(f.lat*D);
            f.path=[];
            for(let k=-4;k<=4;k++){
              let best=null;
              for(const d of [0,-.5,.5]){
                const lat=f.lat+a*k+b*d,lon=f.lon+(-b*k+a*d)/c;
                const i=Math.round(180-lat*2)*W+wrap(Math.round(lon*2));
                if(!valid(i))continue;
                const score=(p?-p[i]:cv[i])*(f.kind==='trough'?1:-1)-.12*abs(d);
                if(!best||score>best.score)best={lon,lat,score};
              }
              if(best)f.path.push([best.lon,best.lat]);
            }
            if(f.path.length<8)continue;
          }
          buckets[bucket].push(f);accepted.push(f);
        }
        reduced.push(...accepted);
      }
      for(const [k,sep] of Object.entries({low:5,high:5,con:4,out:4,flow:5,weak:5}))keep(features.filter(t=>t.kind===k),sep);
      for(const k of ['trough','ridge'])keep(axes.filter(t=>t.kind===k),8,true);
      function vector(lon,lat){
        const gx=(lon+720)%360*2,gy=180-lat*2;
        if(gy<4||gy>356)return null;
        const x=Math.floor(gx),y=Math.floor(gy),i=y*W+x,r=y*W+wrap(x+1),dx=gx-x,dy=gy-y;
        if(!valid(i)||!valid(r)||!valid(i+W)||!valid(r+W))return null;
        const sample=f=>(1-dy)*(f[i]*(1-dx)+dx*f[r])+dy*(f[i+W]*(1-dx)+dx*f[r+W]);
        return [sample(u),sample(v)];
      }
      return {features:reduced,vector,level,pressure:!!p,t:raw.t,u,v};
    }
    return {decode,analyse};
  }

  // Keep all layers tied to the displayed time. Never substitute a "latest" image.
  const wx={
    analysis:false, sat:0, opacity:.78, key:'', epoch:0, cycle:null, product:null, features:[], report:[],
    state:'',pick:null,cache:new Map(), imagery:{cloud:{},rain:{}}, bands:{low:true,high:true,trough:true,ridge:true,con:true,out:true,flow:true,weak:true}
  };
  const WX=weatherEngine();
  const utcLabel=stamp=>new Date(stamp).toISOString().slice(0,16).replace('T',' ')+' UTC';
  const wrapLon=x=>(x%360+540)%360-180;
  const sleep=t=>new Promise(resolve=>setTimeout(resolve,t));
  function mapContext(){
    if(local)return local.context();
    const raw=location.hash.slice(1), clock=readClock();
    const match=raw.match(/^(current|\d{4}\/\d\d\/\d\d\/\d{4}Z)\/wind\/(surface\/level|isobaric\/(\d+)hPa)(?:\/|$)/);
    if(!match||mode()!=='air')return null;
    const level=Number(match[3])||0;
    const requested=match[1]+'@'+level;
    if(wx.requested!==requested){
      wx.requested=requested;wx.requestedAt=performance.now();
      clearTimeout(wx.delayed);wx.delayed=setTimeout(schedule,1340);
    }
    const id=active('[data-name=z_level]')?.dataset.name;
    if(id&&id!==(level?level+'hPa':'surface'))return null;
    const tt=clock?.[4]?.match(/(\d\d):(\d\d)/);
    if(!clock||!tt)return null;
    const args=[+clock[1],+clock[2]-1,+clock[3],+tt[1],+tt[2]];
    const display=clock[4].toUpperCase().includes('UTC')?Date.UTC(...args):new Date(...args).getTime();
    let stamp=display;
    if(match[1]!=='current'){
      const t=match[1];stamp=Date.UTC(+t.slice(0,4),+t.slice(5,7)-1,+t.slice(8,10),+t.slice(11,13),+t.slice(13,15));
      if(stamp!==display){
        // Some historical and forecast steps are coarser than the hour picker. Wait for a
        // matching displayed model time, level and completed wind resource before accepting it.
        if(Math.abs(stamp-display)>3*3600e3||performance.now()-wx.requestedAt<1200||!$('notice').hidden)return null;
        const day=new Date(display).toISOString();
        const file=day.slice(0,10).replace(/-/g,'/')+'/'+day.slice(11,13)+day.slice(14,16);
        const part='-wind-'+(level?'isobaric-'+level+'hPa':'surface-level')+'-gfs-';
        const seen=performance.getEntriesByType('resource').reverse().find(x=>
          /^https:\/\/(gaia|pangaea)\.nullschool\.net\/data\/gfs\//.test(x.name)&&x.name.includes(part));
        if(!seen||!seen.name.includes('/'+file+part))return null;
        stamp=display;
      }
    }
    if(!Number.isFinite(stamp))return null;
    return {stamp,level,key:stamp+'|'+level,now:match[1]==='current',name:level?level+' hPa':'Surface'};
  }
  function urls(c,product){
    const iso=new Date(c.stamp).toISOString(), day=iso.slice(0,10).replace(/-/g,'/'),hh=iso.slice(11,13)+iso.slice(14,16);
    const suffix=c.level?'isobaric-'+c.level+'hPa':'surface-level';
    const fn={pressure:'mean_sea_level_pressure',wind:'wind-'+suffix,rh:'relative_humidity-'+suffix,temp:'temp-'+suffix,cape:'cape',water:'total_precipitable_water',rain:'precip_3hr'}[product];
    const hostNames=['pangaea','gaia'];
    if(c.now||Date.now()-c.stamp<7*864e5)hostNames.reverse();
    const list=[];
    const timeKey=day+'/'+hh+'-'+fn+'-gfs-';
    const entries=performance.getEntriesByType('resource');
    for(let i=entries.length-1;i>=0;i--){
      const url=entries[i].name;
      if(!/^https:\/\/(gaia|pangaea)\.nullschool\.net\/data\/gfs\//.test(url)||!(url.includes('.epak')||url.includes('1.0.json')))continue;
      if(url.includes(timeKey)||c.now&&url.includes('/current/current-'+fn+'-gfs-')){list.push(url);break;}
    }
    if(c.now)list.push('https://gaia.nullschool.net/data/gfs/current/current-'+fn+'-gfs-0.5.epak');
    if(c.stamp<Date.UTC(2015,2,1))list.push('https://pangaea.nullschool.net/data/gfs/'+timeKey+'1.0.json');
    for(const sub of hostNames)list.push('https://'+sub+'.nullschool.net/data/gfs/'+timeKey+'0.5.epak');
    if(c.stamp<Date.UTC(2016,0,1))list.push('https://pangaea.nullschool.net/data/gfs/'+timeKey+'1.0.json');
    return [...new Set(list)];
  }
  async function bytesAt(url,signal,ms){
    if(signal.aborted)throw Error('cancelled');
    const controller=new AbortController(), stop=()=>controller.abort(), timer=setTimeout(stop,ms);
    signal.addEventListener('abort',stop,{once:true});
    try{
      const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error('HTTP '+response.status);
      return await response.arrayBuffer();
    }finally{clearTimeout(timer);signal.removeEventListener('abort',stop);}
  }
  async function field(c,kind,signal){
    if(local)return local.field(c,kind,signal,remoteField);
    return remoteField(c,kind,signal);
  }
  async function remoteField(c,kind,signal){
    for(const url of urls(c,kind)){
      if(signal.aborted)break;
      try{return WX.decode(await bytesAt(url,signal,16000),kind,c.stamp,c.level);}catch(e){}
    }
    throw Error('No matching '+kind+' grid');
  }
  function compute(raw,p,terr,signal){
    // Run the spatial scans away from the original animator where the WebView supports workers.
    return new Promise((resolve,reject)=>{
      let job,blob,settled=false,timer;
      function cleanup(){
        settled=true;clearTimeout(timer);job?.terminate();if(blob)URL.revokeObjectURL(blob);
        signal.removeEventListener('abort',cancel);
      }
      function cancel(){cleanup();reject(Error('cancelled'));}
      function localCompute(){
        if(settled)return;
        cleanup();
        try{resolve(WX.analyse(raw,p,terr));}catch(e){reject(e);}
      }
      if(signal.aborted)return cancel();
      try{
        const js=weatherEngine.toString()+';onmessage=function(e){const f=weatherEngine().analyse(...e.data);delete f.vector;postMessage(f,[f.u.buffer,f.v.buffer]);};';
        if(local&&window.SWDPhone)return localCompute();
        if(!local)blob=URL.createObjectURL(new Blob([js],{type:'application/javascript'}));
        job=new Worker(local?'wind.js?analyse':blob);job.onmessage=e=>{cleanup();resolve(e.data);};
        job.onerror=e=>{e.preventDefault();localCompute();};
        signal.addEventListener('abort',cancel,{once:true});
        timer=setTimeout(localCompute,18000);job.postMessage([raw,p,terr]);
      }catch(e){localCompute();}
    });
  }
  let elevation;
  function terrain(){
    if(!elevation&&atlas?.terrain40)elevation=Uint8Array.from(atob(atlas.terrain40),ch=>ch.charCodeAt(0));
    return elevation;
  }
  function wipeAnalysis(){
    wx.epoch++;wx.abort?.abort();clearTimeout(wx.start);wx.abort=null;wx.report=[];wx.product=null;wx.state='';wx.pick=null;
    $('hits').replaceChildren();
  }
  function refreshWeather(){
    if(local?.closed)return;
    const c=mapContext();
    const k=c?.key||'';
    if(k!==wx.key){
      const old=wx.cycle;
      wx.cycle=c;wx.key=k;wipeAnalysis();smartReset(c);
      if(!c||c.stamp!==old?.stamp)resetPictures();
      if(panel==='detail')close();
      refreshOverlayStatus();requestDraw(true);
    }
    if(wx.analysis&&prepared&&c&&!wx.state){
      const current=wx.epoch;
      if(wx.cache.has(k)){
        wx.product=wx.cache.get(k);wx.state='ready';requestDraw(true);
      }else{
        wx.state='loading';const abort=new AbortController();wx.abort=abort;
        wx.start=setTimeout(async()=>{
          try{
            const [raw,p]=await Promise.all([field(c,'wind',abort.signal),
              c.level?null:field(c,'pressure',abort.signal).catch(()=>null)]);
            if(current!==wx.epoch)return;
            const result=await compute(raw,p,terrain(),abort.signal);
            if(current!==wx.epoch||wx.key!==k||mapContext()?.key!==k)return;
            wx.product=result;wx.state='ready';
            wx.cache.set(k,result);if(wx.cache.size>4)wx.cache.delete(wx.cache.keys().next().value);
          }catch(err){
            if(current!==wx.epoch)return;
            wx.state='error';wx.product=null;
          }
          requestDraw(true);refreshOverlayStatus();
        },220);
      }
      refreshOverlayStatus();
    }
    if(wx.sat&&c&&!moving)queuePictures();
  }
  // One georeferenced frame per product, with transparent no-data pixels. No forecast substitution.
  function clearFrame(type){
    const item=wx.imagery[type];
    clearTimeout(item.timer);item.abort?.abort();wx.imagery[type]={};
    const canvas=$(type+'Frame');canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  }
  function resetPictures(){clearFrame('cloud');clearFrame('rain');}
  function envelope(cam,w,h){
    const lon=wrapLon(cam[0]),lat=cam[1],r=cam[2],step=r>4000?2:r>1700?5:10;
    let lo=0,hi=0,south=90,north=-90;
    const cp=Math.cos(lat*RAD),sp=Math.sin(lat*RAD);
    for(let k=0;k<=18;k++)for(let j=0;j<=18;j++){
      const x=(j/18-.5)*w/r,y=(.5-k/18)*h/r,d=x*x+y*y;
      if(d>1)continue;
      const z=Math.sqrt(1-d),a=Math.atan2(x,z*cp-y*sp)/RAD,b=Math.asin(z*sp+y*cp)/RAD;
      lo=Math.min(lo,a);hi=Math.max(hi,a);south=Math.min(south,b);north=Math.max(north,b);
    }
    const mn=x=>Math.floor(x/step-.28)*step,mx=x=>Math.ceil(x/step+.28)*step;
    let left=mn(lon+lo),right=mx(lon+hi);
    if(left< -180||right>180||Math.hypot(w,h)>.99*r*2){left=-180;right=180;}
    const bottom=Math.max(-90,mn(south)),top=Math.min(90,mx(north));
    const size=Math.min(1280/Math.max(right-left,top-bottom),r>3000?22:r>1000?15:10);
    return {left,right,top,bottom,nx:Math.max(120,Math.ceil((right-left)*size)),ny:Math.max(120,Math.ceil((top-bottom)*size))};
  }
  function sources(type,c,cam){
    const lon=wrapLon(cam[0]),t=c.stamp,age=Date.now()-t;
    if(age<0)return [];
    const iodc=lon>=18&&lon<114&&Math.abs(cam[1])<72;
    const fes=lon>=-64&&lon<18&&Math.abs(cam[1])<72;
    const rain=type==='rain',pool=[];
    const add=(family,key,brand)=>pool.push({family,key,brand});
    if(rain){
      if(age<8*3600e3&&(iodc||fes)&&t>=Date.UTC(2022,11,10))add('msg',iodc?'msg_iodc:h63':'msg_fes:h60b','Meteosat rain');
      if(t>=Date.UTC(1998,0,1))add('nasa','IMERG_Precipitation_Rate_30min','NASA IMERG');
    }else{
      if(iodc&&t>=Date.UTC(2020,7,1))add('msg','msg_iodc:ir108','Meteosat IODC');
      if(fes&&t>=Date.UTC(2020,8,1))add('msg','msg_fes:ir108','Meteosat IR');
      if(t>=Date.UTC(2021,5,6,15)&&t%(3*3600e3)===0)add('msg','mumi:worldcloudmap_ir108','EUMETSAT global');
      if(!iodc&&!fes&&age<35*864e5){
        if(lon>96||lon< -174)add('nasa','Himawari_AHI_Band13_Clean_Infrared','Himawari IR');
        else add('nasa',(lon< -106?'GOES-West':'GOES-East')+'_ABI_Band13_Clean_Infrared','GOES IR');
      }
    }
    return pool;
  }
  function rasterURL(src,rect,t){
    const {left,right,top,bottom,nx,ny}=rect,stamp=new Date(t).toISOString();
    if(src.family==='msg'){
      // Constrain GeoServer to a one-second interval. An instant alone permits nearest-time snapping.
      return 'https://view.eumetsat.int/geoserver/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS='+src.key+
        '&STYLES=&CRS=EPSG:4326&BBOX='+[bottom,left,top,right]+'&WIDTH='+nx+'&HEIGHT='+ny+
        '&FORMAT=image/png&TRANSPARENT=TRUE&TIME='+stamp+'/'+new Date(t+1000).toISOString();
    }
    return 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS='+src.key+
      '&STYLES=&SRS=EPSG:4326&BBOX='+[left,bottom,right,top]+'&WIDTH='+nx+'&HEIGHT='+ny+
      '&FORMAT=image/png&TRANSPARENT=TRUE&TIME='+stamp.replace('.000Z','Z');
  }
  async function loadImage(type,item,list){
    const {stamp,rect,abort}=item;
    let empty=false;
    for(const source of list){
      const url=rasterURL(source,rect,stamp);
      for(let attempt=0;attempt<2;attempt++){
        if(abort.signal.aborted)return;
        try{
          const buffer=await frameBytes(url,abort.signal);if(abort.signal.aborted)return;
          if(new DataView(buffer).getUint32(0)!==0x89504e47)throw Error('Image missing');
          const bm=await createImageBitmap(new Blob([buffer],{type:'image/png'}));
          const tmp=document.createElement('canvas');tmp.width=bm.width;tmp.height=bm.height;
          const ctx=tmp.getContext('2d',{willReadFrequently:true});ctx.drawImage(bm,0,0);bm.close();
          if(tmp.width!==rect.nx||tmp.height!==rect.ny)throw Error('Image size mismatch');
          const pixels=ctx.getImageData(0,0,tmp.width,tmp.height).data;
          tmp.width=tmp.height=1;
          let count=0;
          for(let i=0;i<pixels.length;i+=4){
            if(pixels[i+3]<6)continue;
            if(type==='cloud'){
              const ir=pixels[i],light=Math.max(0,(ir-12)/243);
              pixels[i]=225+30*light;pixels[i+1]=238+17*light;pixels[i+2]=255;
              pixels[i+3]*=Math.pow(light,.88);
            }
            if(pixels[i+3]>12)count++;
          }
          if(abort.signal.aborted)return;
          if(!count){empty=true;break;}
          item.pixels=pixels;item.status='ready';item.brand=source.brand;item.src=source;
          plotSatellite(type);refreshOverlayStatus();return;
        }catch(e){
          if(abort.signal.aborted)return;
          if(!attempt)await sleep(1450);
        }
      }
    }
    if(!abort.signal.aborted){
      const cv=$(type+'Frame');cv.getContext('2d').clearRect(0,0,cv.width,cv.height);
      item.status=empty?'empty':list.length?'error':'unavailable';refreshOverlayStatus();
    }
  }
  function queuePictures(){
    if(local?.closed)return;
    const cam=camera(),c=wx.cycle;
    if(!cam||!c||!wx.sat)return;
    const rect=envelope(cam,host.clientWidth,host.clientHeight);
    for(const type of ['cloud','rain']){
      if(!(wx.sat&(type==='cloud'?1:2)))continue;
      const list=sources(type,c,cam),key=JSON.stringify([rect,c.stamp,list.map(x=>x.key)]);
      let item=wx.imagery[type];
      if(item.key===key){plotSatellite(type);continue;}
      const old=item.pixels&&item.stamp===c.stamp&&list.some(src=>src.key===item.src?.key)?item:null;
      if(old){old.abort?.abort();clearTimeout(old.timer);}else clearFrame(type);
      item=wx.imagery[type]={key,stamp:c.stamp,rect,abort:new AbortController(),status:'loading'};
      if(old)plotSatellite(type,old);
      item.timer=setTimeout(()=>loadImage(type,item,list),280);
      refreshOverlayStatus();
    }
  }
  function plotSatellite(type,frame=null){
    const item=frame||wx.imagery[type],canvas=$(type+'Frame'),cam=camera();
    if(!item.pixels||moving||!cam||item.stamp!==wx.cycle?.stamp)return;
    const w=host.clientWidth,h=host.clientHeight,ck=[cam,w,h].join(',');
    if(item.drawn===ck&&!frame)return;
    item.drawn=ck;
    const factor=Math.min(1.35,900/Math.sqrt(w*h));
    canvas.width=Math.ceil(w*factor);canvas.height=Math.ceil(h*factor);
    const cx=canvas.getContext('2d'),nx=canvas.width,ny=canvas.height,im=cx.createImageData(nx,ny);
    const dest=new Uint32Array(im.data.buffer),src=new Uint32Array(item.pixels.buffer),box=item.rect;
    const lon=wrapLon(cam[0]),R=cam[2],sp=Math.sin(cam[1]*RAD),cp=Math.cos(cam[1]*RAD);
    const wxScale=box.nx/(box.right-box.left),hyScale=box.ny/(box.top-box.bottom);
    for(let j=0;j<ny;j++){
      const y=(.5-(j+.5)/ny)*h/R;
      for(let i=0;i<nx;i++){
        const x=((i+.5)/nx-.5)*w/R,r2=1-x*x-y*y;
        if(r2<=0)continue;
        const z=Math.sqrt(r2),lng=wrapLon(lon+Math.atan2(x,cp*z-sp*y)/RAD),lat=Math.asin(sp*z+cp*y)/RAD;
        const xx=Math.floor((type==='smart'?((lng-box.left+360)%360):lng-box.left)*wxScale),yy=Math.floor((box.top-lat)*hyScale);
        if(xx>=0&&xx<box.nx&&yy>=0&&yy<box.ny)dest[j*nx+i]=src[yy*box.nx+xx];
      }
    }
    cx.putImageData(im,0,0);
  }

  const symbols={
    low:['L','Low','#ff626c'],high:['H','High','#64c4ff'],trough:['T','Trough','#ff955b'],ridge:['R','Ridge','#9cc9ff'],
    con:['→←','Convergence','#ffa8f4'],out:['←→','Divergence','#ffe071'],flow:['➜','Wind belt','#56ffed'],weak:['=','Weak winds','#f3f5ff']
  };
  const glyph=f=>symbols[f.kind][0]+(!f.direct&&['low','high','trough','ridge'].includes(f.kind)?'?':'');
  function markName(f){
    if(f.kind==='low'||f.kind==='high'){
      if(f.direct)return symbols[f.kind][1]+' pressure';
      return f.kind==='low'?'Cyclonic flow':'Anticyclonic flow';
    }
    return ['trough','ridge'].includes(f.kind)?'Possible '+symbols[f.kind][1].toLowerCase():symbols[f.kind][1];
  }
  function gridVector(product,lon,lat){
    const x=(lon+720)%360*2,y=180-lat*2;
    if(y<6||y>354)return null;
    const i=Math.floor(y)*720+Math.floor(x),j=Math.floor(y)*720+(Math.floor(x)+1)%720;
    if(product.level&&elevation&&elevation[i]*40>44330*(1-Math.pow(product.level/1013.25,.1903))+80)return null;
    const t=x%1,q=y%1;
    function mix(a){return (1-q)*(a[i]*(1-t)+a[j]*t)+q*(a[i+720]*(1-t)+a[j+720]*t);}
    return [mix(product.u),mix(product.v)];
  }
  function follow(f,project,r){
    const path=[project(f.lon,f.lat)];
    for(const s of [-1,1]){
      let lon=f.lon,lat=f.lat;
      for(let k=0;k<10;k++){
        const pair=gridVector(wx.product,lon,lat);if(!pair)break;
        const len=Math.hypot(...pair);if(len<3.5)break;
        const step=s*Math.min(.68,6/(RAD*r))/len;
        lon+=pair[0]*step/Math.cos(lat*RAD);lat+=pair[1]*step;
        const p=project(lon,lat);if(!p)break;
        if(s<0)path.unshift(p);else path.push(p);
      }
    }
    return path;
  }
  function renderSignals(screen,boxes,free,w,h,scale){
    $('hits').replaceChildren();wx.report=[];wx.marks=[];
    if(!wx.analysis||!wx.product||!wx.cycle||wx.product.t!==wx.cycle.stamp||wx.product.level!==wx.cycle.level)return;
    const project=(x,y)=>screen(sphere(x,y)),table={},placed=[];
    const picks=wx.product.features;
    const markerSize=(prefs.big?1.14:1)*(w<345?.92:1);
    for(const f of picks){
      if(!wx.bands[f.kind])continue;
      const pt=project(f.lon,f.lat);if(!pt)continue;
      const [x,y]=pt;
      if(x<12||x>w-12||y<12||y>h-12||(!minimal&&w<658&&y<64))continue;
      const central=Math.hypot((x-w/2)/w,(y-h/2)/h);
      (table[f.kind]??=[]).push({f,x,y,weight:f.score/(.58+central*1.5)});
    }
    const many=w*h>425000?1:0,big=scale>1900;
    const limit={low:3+many,high:3+many,trough:1+many,ridge:1,con:2+many,out:2+many,flow:3+many,weak:1};
    const controls=boxes.slice();
    const onUI=(x,y,pad)=>controls.some(b=>x>b[0]-pad&&x<b[2]+pad&&y>b[1]-pad&&y<b[3]+pad);
    for(const kind of ['low','high','trough','ridge','flow','con','out','weak']){
      const group=table[kind]||[];
      group.sort((a,b)=>b.weight-a.weight);
      let count=0;
      // Spread arrows over the view, with a preference for different flow directions.
      if(kind==='flow'&&group.length>1){
        const left=group.slice(),ordered=[];
        for(const q of left){
          const v=gridVector(wx.product,q.f.lon,q.f.lat);
          q.bearing=v?Math.atan2(v[1],v[0]):0;
        }
        while(left.length&&ordered.length<32){
          for(const q of left){
            let factor=1;
            for(const v of ordered){
              const dot=Math.cos(q.bearing-v.bearing);
              factor=Math.min(factor,Math.min(1,Math.hypot(q.x-v.x,q.y-v.y)/200)*(.77-.23*dot));
            }
            q.rank=factor*q.weight;
          }
          left.sort((a,b)=>b.rank-a.rank);ordered.push(left.shift());
        }
        group.splice(0,group.length,...ordered,...left);
      }
      for(const item of group){
        const {f,x,y}=item;
        if(count>=limit[kind])break;
        const center=kind==='low'||kind==='high',ax=kind==='trough'||kind==='ridge',flow=kind==='flow';
        const rad=(center?Math.min(28,Math.max(19,(f.rad||2.6)*RAD*scale*.66)):ax?13:flow?9:kind==='weak'?13:15)*markerSize;
        if(!free(x-rad,y-rad,x+rad,y+rad,4))continue;
        if(placed.some(t=>Math.hypot(x-t.x,y-t.y)<(kind===t.f.kind?(flow?104:center?79:86):((center||ax)?70:53))*markerSize))continue;
        if(ax||flow){
          let points=ax?f.path.map(p=>project(...p)):follow(f,project,scale);
          if(points.some(p=>!p))continue;
          const mid=Math.floor(points.length/2);
          const clear=p=>p[0]>4&&p[0]<w-4&&p[1]>4&&p[1]<h-4&&!onUI(p[0],p[1],5)&&placed.every(t=>Math.hypot(p[0]-t.x,p[1]-t.y)>t.rad+6);
          if(!clear(points[mid]))continue;
          let a=mid,b=mid;
          while(a>0&&clear(points[a-1]))a--;
          while(b+1<points.length&&clear(points[b+1]))b++;
          points=points.slice(a,b+1);
          if(points.length<(flow?9:3))continue;
          const start=points[0],end=points[points.length-1];
          if(Math.hypot(start[0]-end[0],start[1]-end[1])<(big?42:34))continue;
          item.path=points;
          if(flow){item.x=points[Math.floor(points.length/2)][0];item.y=points[Math.floor(points.length/2)][1];}
        }
        item.rad=rad;
        boxes.push(Object.assign([item.x-rad-1,item.y-rad-1,item.x+rad+1,item.y+rad+1],{path:flow}));
        if(item.path){
          for(let n=0;n<item.path.length;n+=2){
            const [a,b]=item.path[n];boxes.push(Object.assign([a-2,b-2,a+2,b+2],{path:true}));
          }
          if(flow){
            const [a,b]=item.path[item.path.length-1];
            boxes.push([a-7,b-7,a+7,b+7]);
          }
        }
        placed.push(item);count++;
      }
    }
    wx.report=placed.map(q=>q.f);wx.marks=placed;
    function trace(points,color,weight,dash){
      ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.setLineDash(dash);ctx.lineWidth=weight+2.6;ctx.strokeStyle='#051629e8';ctx.stroke();
      ctx.lineWidth=weight;ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash([]);
    }
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const {f,path} of placed){
      if(!path)continue;
      const color=symbols[f.kind][2];
      if(f.kind==='flow'){
        trace(path,color,2.6,[]);
        const [x,y]=path[path.length-1],[px,py]=path[path.length-3],a=Math.atan2(y-py,x-px);
        const arm=z=>[x-10*Math.cos(z),y-10*Math.sin(z)];
        trace([arm(a-.5),[x,y],arm(a+.5)],color,3,[]);
      }else trace(path,color,3,[7,5]);
    }
    for(const {f,x,y,rad} of placed){
      const key=f.kind,[,label,color]=symbols[key];
      const center=key==='low'||key==='high';
      if(key!=='flow'){
        ctx.beginPath();ctx.arc(x,y,rad,0,2*Math.PI);
        ctx.fillStyle=center?'#051528a8':'#061326e8';ctx.fill();
        if(key==='weak')ctx.setLineDash([2,3]);
        ctx.lineWidth=center?5:3;ctx.strokeStyle='#041020e6';ctx.stroke();
        ctx.lineWidth=center?2.8:1.6;ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash([]);
        ctx.font='800 '+((center?21:key==='weak'?18:14)*markerSize)+'px system-ui,sans-serif';
        const g=glyph(f);ctx.fillStyle=color;
        if(center){
          ctx.strokeStyle='#170f1a';ctx.lineWidth=3.2;ctx.strokeText(g,x,y);
        }
        if(key==='con'||key==='out'){
          ctx.strokeStyle=color;ctx.lineWidth=1.9;
          for(const sign of [-1,1]){
            const offset=sign*markerSize;
            const a=x+offset*(key==='con'?10:2.6),b=x+offset*(key==='con'?2.6:10);
            const arm=b+offset*(key==='con'?3.1:-3.1);
            ctx.beginPath();ctx.moveTo(a,y);ctx.lineTo(b,y);
            ctx.moveTo(arm,y-3.4);ctx.lineTo(b,y);ctx.lineTo(arm,y+3.4);ctx.stroke();
          }
        }else ctx.fillText(g,x,y);
      }
      const hit=document.createElement('button');
      hit.className='wxHit';hit.setAttribute('aria-label',markName(f)+' '+f.lat+', '+f.lon);
      hit.style.left=x+'px';hit.style.top=y+'px';
      hit.onclick=()=>{wx.pick=f;sheet('detail');};$('hits').append(hit);
    }
    ctx.restore();
    if(panel==='explain')drawReport();
  }
  function compass(x,y){
    return ['shumal','shumal mashriq','mashriq','janub mashriq','janub','janub maghrib','maghrib','shumal maghrib'][(Math.round(Math.atan2(x,y)*4/Math.PI)+8)%8];
  }
  function geoText(f){
    const coord=Math.abs(f.lat).toFixed(1)+'°'+(f.lat<0?'S':'N')+'  '+Math.abs(f.lon).toFixed(1)+'°'+(f.lon<0?'W':'E');
    // Prefer a regional reference city at synoptic scales. Fall back to the closest settlement.
    const big=nearest([f.lon,f.lat],180,740);
    const near=big||nearest([f.lon,f.lat],550);
    if(!near)return coord;
    const city=near.city;
    const dir=compass(wrapLon(f.lon-city[2])*Math.cos(f.lat*RAD),f.lat-city[3]);
    return (near.km<12?city[0]+' ke qareeb':city[0]+' se '+near.km+' km '+dir)+' · '+coord;
  }
  function describe(f){
    const s=f.kind,val=f.value;
    if(s==='high'||s==='low'){
      const low=s==='low',ccw=low===(f.lat>=0);
      if(f.direct)return 'Sea-level pressure '+val.toFixed(1)+' hPa hai. Ye aas paas ke ilaqon se '+(low?'kam':'zyada')+' hai.';
      return 'Is level par hawa ghari ki '+(ccw?'ulti':'seedhi')+' simt ghoom rahi hai. '+(low?'Low':'High')+' ka ishara hai. Surface pressure ki tasdeeq alag se karein.';
    }
    if(s==='con')return 'Yahan hawayen mil rahi hain. '+(wx.product.level===0||wx.product.level>=850?'Nami ho to hawa uthne aur badal banne mein madad mil sakti hai.':'Is se akelay barish ka faisla nahi hota.');
    if(s==='out')return 'Hawa yahan se phail rahi hai. '+(wx.product.level>0&&wx.product.level<=300?'Neeche se hawa uthne mein madad mil sakti hai.':'Ye selected level par hawa ka phailao hai.');
    if(s==='trough'||s==='ridge')return (f.direct?(s==='trough'?'Kam':'Zyada')+' pressure ki lambi patti':'Hawa ke rukh aur ghoomao se '+(s==='trough'?'cyclonic':'anticyclonic')+' patti')+' ka andaza hai. Dashed line iski mumkin jagah dikhati hai.';
    if(s==='weak')return 'Is ilaqay ki ausat harkat taqreeban '+Math.round(val*3.6)+' km/h hai. Dotted circle nisbatan halki hawa dikha raha hai.';
    const v=gridVector(wx.product,f.lon,f.lat);
    return v?'Hawa '+compass(-v[0],-v[1])+' se '+compass(v[0],v[1])+' ki taraf, taqreeban '+Math.round(f.value*3.6)+' km/h. Teer is waqt ka rukh dikhata hai.':'Wind path';
  }

  // SWD analysis and observation controls. Both start off so the initial globe stays uncluttered.
  const frameNames=['','Cloud','Rain','Cloud + Rain'];
  function pictureState(type,full=false){
    const item=wx.imagery[type],name=type==='cloud'?'Cloud':'Rain';
    switch(item.status){
      case 'ready':return full?item.brand+' · '+(type==='cloud'?'IR':'rain rate'):name+' ✓';
      case 'empty':return full?name+' · No visible pixels or no coverage':name+' empty';
      case 'unavailable':return full?name+' · Outside time or area coverage':name+' N/A';
      case 'error':return full?name+' · No frame received. Try again.':name+' failed';
      default:return name+'…';
    }
  }
  function updateOpacity(){
    $('cloudFrame').style.opacity=String(wx.opacity*(wx.sat===3?.82:1));
    $('rainFrame').style.opacity=String(wx.opacity);
  }
  function refreshOverlayStatus(){
    press('analysis',wx.analysis);press('satellite',wx.sat);
    set('satName',wx.sat?frameNames[wx.sat]:'Satellite');
    const bits=[],c=wx.cycle;
    if(wx.analysis||wx.sat){
      if(c){
        bits.push(utcLabel(c.stamp).slice(11));
        if(wx.analysis)bits.push(wx.state==='ready'?(wx.product.pressure?'MSLP + wind':c.level?c.name:'Wind only'):wx.state==='error'?'No grid':'Analysing…');
        if(wx.sat&1)bits.push(pictureState('cloud'));
        if(wx.sat&2)bits.push(pictureState('rain'));
      }else bits.push(mode()==='air'?'Waiting for wind time…':'Choose Air → Wind');
    }
    const text=bits.join('  ·  ');
    if($('wxStatus').textContent!==text){
      set('wxStatus',text);$('wxStatus').hidden=!text;requestDraw(true);
    }
    $('wxStatus').classList.toggle('missing',/failed|N\/A|No grid|empty/.test(text));
    updateOpacity();pointDescription();
    if(panel==='satellite')satMessage();
    if(panel==='explain')drawReport();
  }
  function setSatellite(mask){
    wx.sat=mask;
    if(!(mask&1))clearFrame('cloud');
    if(!(mask&2))clearFrame('rain');
    refreshWeather();refreshOverlayStatus();requestDraw(true);
  }
  function satMessage(){
    const row=$('satMessage');if(!row)return;
    const lines=[];
    if(!wx.cycle)lines.push('Select a wind date and level in Air mode.');
    else {
      lines.push(utcLabel(wx.cycle.stamp)+'  ·  '+wx.cycle.name);
      if(wx.sat&1)lines.push(pictureState('cloud',true));
      if(wx.sat&2)lines.push(pictureState('rain',true));
    }
    row.textContent=lines.join('\n');
    const legend=$('rainKey');
    if(legend){
      const src=wx.imagery.rain.src?.family;
      legend.hidden=!src;legend.classList.toggle('blue',src==='msg');
    }
  }
  function satelliteOptions(){
    const line=textRow('');line.id='satMessage';
    for(const [n,name,key] of [[1,'Cloud IR','cloud'],[2,'Rain','rain'],[3,'Cloud + Rain','layers'],[0,'Off','off']]){
      choice(name,key,()=>setSatellite(n),wx.sat===n).dataset.mask=n;
    }
    const slider=document.createElement('label');
    slider.className='wide alpha';
    slider.innerHTML='<span>Opacity</span><input aria-label="Satellite opacity" type="range" min="15" max="100" step="1"><output></output>';
    const bar=slider.querySelector('input'),out=slider.querySelector('output');
    bar.value=Math.round(wx.opacity*100);
    bar.oninput=()=>{out.value=bar.value+'%';wx.opacity=bar.value/100;updateOpacity();};
    bar.oninput();box.append(slider);
    const strip=document.createElement('div');strip.id='rainKey';strip.className='wide';
    strip.innerHTML='<span>Light rain</span><i></i><span>Heavy</span>';box.append(strip);
    satMessage();
    loopOptions();
    if(wx.sat)choice('Reload satellite','reset',()=>{resetPictures();setSatellite(wx.sat);},undefined,true);
    textRow('Safed rang infrared image mein thanday badal ya satah dikhata hai. Rain satellite se barish ki shiddat ka andaza hai.');
    textRow('Tasveer wind ke waqt ki hoti hai. Naya data der se aa sakta hai. Purani dates, forecast aur kuch ilaqon ki coverage mehdood hai.');
  }
  function setAnalysis(on){
    wx.analysis=on;
    if(!on)wipeAnalysis();
    refreshWeather();refreshOverlayStatus();requestDraw(true);
  }
  function filterOptions(){
    choice('Back to details','prev',()=>sheet('explain'),undefined,true);
    for(const [s,info] of Object.entries(symbols)){
      const row=toggle(info[1],null,wx.bands[s],v=>{wx.bands[s]=v;requestDraw(true);});
      row.prepend(symbolBadge(s,info[0]));
    }
    choice('Show all','reset',()=>{for(const k in wx.bands)wx.bands[k]=true;requestDraw(true);sheet('filters');},undefined,true);
  }
  function symbolBadge(key,txt){
    const badge=document.createElement('b');badge.className='badge';badge.textContent=txt;badge.style.color=symbols[key][2];
    return badge;
  }
  function reportCard(f,detail){
    const elem=document.createElement(detail?'div':'button');elem.className='wxCard wide';
    elem.append(symbolBadge(f.kind,glyph(f)));
    const loc=document.createElement('span'),desc=document.createElement('small');
    loc.textContent=markName(f)+(f.direct&&['low','high'].includes(f.kind)?' · '+f.value.toFixed(1)+' hPa':'');
    desc.textContent=geoText(f);loc.append(desc);elem.append(loc);
    if(!detail){
      elem.insertAdjacentHTML('beforeend',icon('next'));
      elem.onclick=()=>{wx.pick=f;sheet('detail');};
    }
    box.append(elem);
    if(detail)textRow(describe(f)).classList.add('explanation');
  }
  function detailOptions(){
    const f=wx.pick;
    if(!f||!wx.cycle||!wx.product){textRow('Select a new marker.');return;}
    textRow(wx.cycle.name+'   ·   '+utcLabel(wx.cycle.stamp),true);
    reportCard(f,true);
    if(['low','high'].includes(f.kind))choice('Track this centre','trace',()=>{A.anchor=f;sheet('tracker');},undefined,true);
    choice('View here','center',()=>changeView(0,[null,null,f.lon,f.lat,2050]));
    choice('All details','layers',()=>sheet('explain'));
  }
  function drawReport(){
    const scroll=box.scrollTop;
    box.replaceChildren();
    choice('Smart Analysis','prev',()=>sheet('smart'),undefined,true);
    if(!wx.analysis){
      choice('Enable analysis','gauge',()=>setAnalysis(true),undefined,true,'',true);
      textRow('Low, high, trough aur hawa ki harkat dekhne ke liye Analysis on karein.');
      return;
    }
    if(!wx.cycle){
      textRow('Air mode mein wind ki date aur height select karein.');return;
    }
    textRow(wx.cycle.name+'   ·   '+utcLabel(wx.cycle.stamp),true);
    choice('Choose map symbols','menu',()=>sheet('filters'),undefined,true,'Filter');
    if(wx.state==='error'){
      textRow('Is waqt aur level ka wind grid nahi mila. Connection aur date check karein.');
      choice('Try again','reset',()=>{wipeAnalysis();refreshWeather();},undefined,true,'',true);
    }else if(!wx.product)textRow('Wind data parh rahe hain…');
    else {
      textRow(wx.product.pressure?'L / H sea-level pressure ke markaz hain. Dashed line trough ya ridge ka andaza hai.':
        (wx.product.level?'':'Sea-level pressure nahi mila. ')+'L? / H? hawa ki gardish dikhate hain. T? / R? mumkin trough ya ridge hain. Ye surface pressure ki tasdeeq nahi.');
      textRow('On this map  ·  '+wx.report.length,true);
      if(!wx.report.length)textRow('Is view mein koi numaya nishaan nahi. Filter check karein ya zoom out karein.');
      else for(const f of wx.report)reportCard(f,false);
      textRow('Nishaan par tap karein. Map par sirf chand numaya ilaqay dikhte hain. Ye tajribati tajziya hai, weather warning nahi.');
    }
    box.scrollTop=scroll;
  }
  $('analysis').onclick=()=>setAnalysis(!wx.analysis);
  $('satellite').onclick=()=>{if(A.loop)stopLoop(false);sheet('satellite');};
  $('explain').onclick=()=>sheet('smart');
  // Hit-test only completed taps. Both fingers always reach the interactive globe during a pinch.
  function findSignal(x,y){
    if(!wx.analysis||!wx.product||!wx.marks||moving||panel)return null;
    let best=Infinity,found;
    for(const m of wx.marks){
      let d=Math.hypot(m.x-x,m.y-y);
      if(d<=Math.max(18,m.rad)&&d<best){best=d;found=m.f;}
      if(!m.path)continue;
      for(const pt of m.path){
        d=Math.hypot(pt[0]-x,pt[1]-y);
        if(d<11&&d<best){best=d;found=m.f;}
      }
    }
    return found;
  }
  function markerPick(f){
    if(!f||!wx.product||panel)return;
    wx.pick=f;sheet('detail');
    // A touch can also have selected the underlying globe. Keep only the chosen detail sheet.
    for(const delay of [80,380])setTimeout(()=>{
      if(panel==='detail'&&wx.pick===f&&point())closePoint();
    },delay);
  }
  if(!local)window.addEventListener('click',e=>{
    if(!e.composedPath().includes(surface))return;
    const f=findSignal(e.clientX,e.clientY);
    if(f){e.preventDefault();e.stopPropagation();markerPick(f);}
  },{capture:true});
  function pointDescription(){
    const pin=point(),out=$('pointWind');
    let msg='';
    if(pin&&wx.analysis&&wx.product&&wx.cycle&&wx.product.t===wx.cycle.stamp){
      const v=gridVector(wx.product,...pin);
      if(v){
        const angle=$('readings').textContent.match(/(\d+(?:\.\d+)?)°\s*@/);
        const a=angle?Number(angle[1])*RAD:Math.atan2(-v[0],-v[1]);
        msg=Math.hypot(...v)<.8?'Hawa bohat halki hai. Rukh badal sakta hai.':
          'Hawa '+compass(Math.sin(a),Math.cos(a))+' se '+compass(-Math.sin(a),-Math.cos(a))+' ki taraf hai.';
      }else msg='Is jagah par is level ka andaza mo’tabar nahi hai.';
    }
    if(out.textContent!==msg){out.textContent=msg;out.hidden=!msg;requestDraw(true);}
  }

  // All spatial diagnostics run on a north-to-south 0.5-degree mesh.
  function smartMath(){
    const R=Math.PI/180,W=720,H=361,N=W*H,ok=Number.isFinite;
    const wrap=x=>((x%360)+540)%360-180;
    const within=(x,l,h)=>Math.min(h,Math.max(x,l));
    const index=(lon,lat)=>Math.round(180-2*within(lat,-90,90))*720+((Math.round(2*lon)%720+720)%720);
    const cell=(i)=>({lon:wrap((i%W)*.5),lat:90-Math.floor(i/W)*.5});
    function distance(a,b){
      const d=Math.sin((a.lat-b.lat)*R/2)**2+Math.cos(a.lat*R)*Math.cos(b.lat*R)*Math.sin((a.lon-b.lon)*R/2)**2;
      return 12742*Math.asin(Math.sqrt(within(d,0,1)));
    }
    function valid(d,l,i){
      return i>=0&&i<N&&(!l||!d.ground||d.ground[i]*40<44330*(1-(l/1013.25)**.1903)+80);
    }
    function neighbors(i){
      const x=i%W;
      return [i+(x<2?W-2:-2),i+(x>=W-2?2-W:2),i-W*2,i+W*2];
    }
    // Centered differences in physical distances. Rates below are in 10^-5 per second.
    function kinematics(d,l,i){
      const w=d['w'+l],phi=(90-Math.floor(i/W)*.5)*R;
      if(!w||Math.abs(phi)>85*R||!valid(d,l,i))return null;
      const [a,b,n,s]=neighbors(i);
      if(!valid(d,l,a)||!valid(d,l,b)||!valid(d,l,n)||!valid(d,l,s))return null;
      const {u,v}=w,m=1/Math.cos(phi),z=.015696*Math.tan(phi);
      return {div:.44966*((u[b]-u[a])*m+v[n]-v[s])-v[i]*z,
        vort:.44966*((v[b]-v[a])*m-u[n]+u[s])+u[i]*z};
    }
    function humidity(d,l,i){
      const rh=d['h'+l]?.[i],tk=d['t'+l]?.[i];
      if(!ok(rh)||!ok(tk)||!valid(d,l,i))return NaN;
      const tc=tk-273.15,e=Math.min(rh,100)*.06112*Math.exp(17.67*tc/(tc+243.5));
      const p=l||((d.pressure?.[i]||1013.25)*Math.exp(-(d.ground?.[i]||0)*40/8300));
      return 622*e/(p-.378*e);
    }
    function moisture(d,l,i){
      const w=d['w'+l],rh=d['h'+l]?.[i],phi=(90-Math.floor(i/W)*.5)*R;
      if(!ok(rh)||!w||!valid(d,l,i)||Math.abs(phi)>85*R)return {zone:0};
      const [a,b,n,s]=neighbors(i),{u,v}=w;
      const q=humidity(d,l,i),m=1/Math.cos(phi);
      const flux=-.036*(.44966*((u[b]*humidity(d,l,b)-u[a]*humidity(d,l,a))*m+v[n]*humidity(d,l,n)-v[s]*humidity(d,l,s))-v[i]*q*.015696*Math.tan(phi));
      // Horizontal convergence of q V, g/kg/hour. Do not label RH alone as flux convergence.
      const zone=rh>=65&&q>=1&&flux>=.42?3:rh>=70?1:rh<=35?2:4;
      return {rh,q,flux,zone};
    }
    function potential(d,i){
      const l=valid(d,850,i)?850:0;
      const h=d['h'+l]?.[i],mid=valid(d,700,i)?d.h700?.[i]:NaN;
      const pw=d.water?.[i],c=d.cape?.[i],lo=kinematics(d,l,i)?.div,up=kinematics(d,250,i)?.div;
      if(![h,mid,pw,c,lo].every(ok))return {zone:0};
      const moist=h>=65&&mid>=50, lift=lo<-.65,unstable=c>=350;
      const score=(h>=75?2:h>=60?1:0)+(mid>=70?2:mid>=50?1:0)+(pw>=40?2:pw>=24?1:0)+
        (c>=1000?2:unstable?1:0)+(lo<=-1.4?2:lift?1:0)+(up>=.8?1:0);
      const zone=moist&&score>=7&&(lift||unstable)?3:score>=4&&(h>=55||mid>=60)?2:1;
      return {zone,l,h,mid,pw,c,lo,up,score};
    }
    function raster(d,l,kind){
      const rgba=new Uint8ClampedArray(N*4),colors=kind==='wet'?
        [[144,160,176,88],[14,224,255,126],[212,127,45,154],[190,80,255,197],[9,22,52,82]]:
        [[147,155,168,108],[243,82,88,130],[255,196,41,148],[15,237,130,162]];
      let validCount=0;
      for(let i=0;i<N;i++){
        const z=(kind==='wet'?moisture(d,l,i):potential(d,i)).zone;
        if(z)validCount++;rgba.set(colors[z],i*4);
      }
      return {pixels:rgba,count:validCount};
    }
    function wind(d,l,i){
      const w=d['w'+l];if(!w||!valid(d,l,i))return null;
      const u=w.u[i],v=w.v[i];if(!ok(u)||!ok(v))return null;
      return {u,v,speed:Math.hypot(u,v),...kinematics(d,l,i)};
    }
    function shear(d,i){
      const l=wind(d,850,i),h=wind(d,250,i);
      return l&&h?Math.hypot(h.u-l.u,h.v-l.v):NaN;
    }
    // An instantaneous, upstream streamline. This deliberately does not claim a parcel's path in time.
    function upstream(d,l,pt,steps=24){
      const path=[pt];let {lon,lat}=pt;
      for(let j=0;j<steps;j++){
        const uv=wind(d,l,index(lon,lat));if(!uv||uv.speed<1.5||Math.abs(lat)>78)break;
        const step=Math.min(.42,uv.speed*.033);
        lon=wrap(lon-step*uv.u/uv.speed/Math.cos(lat*R));lat-=step*uv.v/uv.speed;
        path.push({lon,lat});
      }
      return path;
    }
    function nearestCore(features,pt,kind,radius){
      let found=null,best=radius;
      for(const f of features||[]){
        if(f.kind!==kind)continue;
        const km=distance(pt,f);
        if(km<=best){best=km;found=f;}
      }
      return found;
    }
    function match(track,pool){
      const f=track[track.length-1],pre=track[track.length-2],p=pre?
        {lat:2*f.lat-pre.lat,lon:wrap(f.lon+wrap(f.lon-pre.lon))}:f;
      const choices=[];
      for(const n of pool){
        if(n.kind!==f.kind||!!n.direct!==!!f.direct||distance(n,f)>550)continue;
        const diff=Math.abs(n.value-f.value);
        if(diff>(f.direct?18:22))continue;
        const cost=.55*distance(p,n)+.45*distance(f,n)+diff*(f.direct?9:6);
        choices.push({n,cost});
      }
      choices.sort((a,b)=>a.cost-b.cost);
      if(!choices.length||choices[0].cost>560||choices[1]&&choices[1].cost-choices[0].cost<55)return null;
      return choices[0].n;
    }
    function trend(track){
      if(track.length<2)return null;
      const f=track[0],p=track[1],a=track[Math.min(2,track.length-1)],span=Math.min(2,track.length-1);
      const delta=(f.value-a.value)*(f.direct&&f.kind==='low'?-1:1)/span;
      const km=distance(f,a)/span;
      const guess={lon:wrap(f.lon+wrap(f.lon-a.lon)/span),lat:f.lat+(f.lat-a.lat)/span};
      const consistent=span<2||distance(guess,{lat:2*f.lat-p.lat,lon:wrap(2*f.lon-p.lon)})<200;
      return {delta,km,guess:km>30&&consistent&&Math.abs(guess.lat)<80?guess:null};
    }
    return {valid,wrap,index,cell,distance,moisture,potential,wind,raster,upstream,shear,nearestCore,match,trend};
  }

  const M=smartMath(),hour=3600000,levels=[0,850,700,500,250];
  const A={expert:false,shade:'',map:null,shadeInfo:'',track:null,route:null,loop:null,view:0,revision:0,
    token:new AbortController(),fields:new Map(),pending:new Map(),scans:new Map(),wait:[],busy:0,reading:null,anchor:null};
  try{A.expert=localStorage.getItem('swd.expert')==='yes';}catch(_){}
  function remember(map,k,value,limit){
    map.delete(k);map.set(k,value);
    if(map.size>limit)map.delete(map.keys().next().value);
    return value;
  }
  function contextAt(c,l=c.level,h=0){
    const stamp=c.stamp+h*hour;
    return {stamp,now:c.now&&!h,level:l,key:stamp+'|'+l,name:l?l+' hPa':'Surface'};
  }
  const scalarTypes={w:'wind',t:'temp',h:'rh'};
  const rainKeys=['w850','w0','h850','h0','h700','cape','water','w250'];
  const profileKeys=[...rainKeys,'w700','w500','h500','t850','t0','pressure'];
  function timedGrid(c,k){
    const tag=c.stamp+'/'+k;
    if(A.fields.has(tag))return Promise.resolve(remember(A.fields,tag,A.fields.get(tag),20));
    if(A.pending.has(tag))return A.pending.get(tag);
    const signal=A.token.signal;
    const m=k.match(/^([wth])(\d+)$/),type=m?scalarTypes[m[1]]:k,l=m?+m[2]:0;
    const work=(async()=>{
      if(A.busy>=4)await new Promise(go=>A.wait.push(go));
      A.busy++;
      try{
        if(signal.aborted)return null;
        const data=await field(contextAt(c,l),type,signal);
        if(signal.aborted)return null;
        return remember(A.fields,tag,data,20);
      }catch(_){return null;}
      finally{A.busy--;A.wait.shift()?.();}
    })();
    A.pending.set(tag,work);
    work.finally(()=>{if(A.pending.get(tag)===work)A.pending.delete(tag);});
    return work;
  }
  async function getPack(c,keys,progress){
    const d={ground:terrain()};let done=0;
    const list=[...new Set(keys)];
    await Promise.all(list.map(async k=>{
      d[k]=await timedGrid(c,k);
      if(progress)progress(++done,list.length);
    }));
    return d;
  }
  async function scanAt(c,wantPressure=true){
    const useP=wantPressure&&!c.level;
    const tag=c.key+(useP?'p':'v');
    const cached=A.scans.get(tag)||wx.cache.get(c.key);
    if(cached&&cached.pressure===useP)return cached;
    const signal=A.token.signal;
    const d=await getPack(c,['w'+c.level,...useP?['pressure']:[]]);
    if(signal.aborted||!d['w'+c.level])return null;
    try{
      const result=await compute(d['w'+c.level],d.pressure,d.ground,signal);
      if(signal.aborted)return null;
      const slim={features:result.features,pressure:result.pressure,t:c.stamp,level:c.level};
      return remember(A.scans,c.key+(result.pressure?'p':'v'),slim,13);
    }catch(_){return null;}
  }
  function gridInWorker(d,l,kind,signal){
    return new Promise((resolve,reject)=>{
      let w,url,timer,finished=false;
      function cleanup(){finished=true;clearTimeout(timer);w?.terminate();if(url)URL.revokeObjectURL(url);signal.removeEventListener('abort',cancel);}
      function cancel(){cleanup();reject(Error('cancelled'));}
      function fallback(){if(finished)return;cleanup();try{resolve(M.raster(d,l,kind));}catch(err){reject(err);}}
      if(signal.aborted)return cancel();
      try{
        const src=smartMath.toString()+';onmessage=e=>{const out=smartMath().raster(...e.data);postMessage(out,[out.pixels.buffer]);}';
        if(local&&window.SWDPhone)return fallback();
        if(!local)url=URL.createObjectURL(new Blob([src],{type:'application/javascript'}));
        w=new Worker(local?'wind.js?shade':url);
        w.onerror=e=>{e.preventDefault();fallback();};
        w.onmessage=e=>{cleanup();resolve(e.data);};
        signal.addEventListener('abort',cancel,{once:true});
        timer=setTimeout(fallback,18000);w.postMessage([d,l,kind]);
      }catch(_){fallback();}
    });
  }
  function clearSmartCanvas(){
    const canvas=$('smartFrame');canvas.width=1;canvas.height=1;
    A.map=null;A.shadeInfo='';A.mapData=null;
  }
  function smartReset(c){
    A.view++;A.token.abort();A.token=new AbortController();A.pending.clear();
    A.revision++;A.track=null;A.anchor=null;A.route=null;clearSmartCanvas();
    if(['city','column','systems','history','tracker'].includes(panel))close();
    if(A.shade&&c&&!A.loop)startShade(c);
    if(panel==='smart'){box.replaceChildren();smartHome();}
    syncSmartBar();
  }
  function setShade(kind){
    A.revision++;A.shade=kind;clearSmartCanvas();
    if(kind&&wx.cycle&&!A.loop)startShade(wx.cycle);
    syncSmartBar();requestDraw(true);
  }
  async function startShade(c){
    const kind=A.shade,l=c.level,rev=++A.revision,signal=A.token.signal;
    const keys=kind==='wet'?['w'+l,'h'+l,'t'+l,...l?[]:['pressure']]:rainKeys;
    const active=()=>!signal.aborted&&rev===A.revision&&c.key===wx.key;
    A.shadeInfo='Loading…';syncSmartBar();
    try{
      const d=await getPack(c,keys,(a,b)=>{if(active()){A.shadeInfo='Loading '+a+'/'+b;syncSmartBar();}});
      if(!active())return;
      const result=await gridInWorker(d,l,kind,signal);
      if(!active())return;
      if(result.count<1)throw Error('no grid');
      A.mapData=d;
      A.map={pixels:result.pixels,stamp:c.stamp,rect:{nx:720,ny:361,left:-.25,right:359.75,top:90.25,bottom:-90.25}};
      A.shadeInfo=kind==='wet'&&!d['t'+l]?'RH only':'';
    }catch(_){if(active())A.shadeInfo='Data unavailable';}
    if(active()){syncSmartBar();requestDraw(true);refreshReading();}
  }
  const shadeNames={wet:'Moisture',zones:'Rain potential'};
  const colors=['#b4c0d2','#fe8081','#ffd250','#49f4ab'];
  const verdict=['Insufficient data','Unfavourable','Moderate','Favourable'];
  function syncSmartBar(){
    pointSummary();
    const el=$('smartStrip'),title=$('smartLabel'),legend=$('smartKey');
    const active=!!(A.shade||A.track||A.loop);
    press('explain',active);el.hidden=!active;
    if(!active)return;
    $('loopPause').hidden=!A.loop;
    if(A.loop){
      title.textContent='Loop  ·  '+(A.loop.i+1)+' / '+A.loop.steps.length;
      legend.textContent=A.loop.message||'Loading…';
      $('loopPause').innerHTML=icon(A.loop.paused?'play':'pause');
      $('loopPause').setAttribute('aria-label',A.loop.paused?'Resume loop':'Pause loop');
    }else if(A.track){
      title.textContent='Track  ·  '+(A.track.points.length-1)*6+'h';
      legend.textContent=A.track.tip?'••• Past    ⇢ +6h estimate':'••• Previous centres';
    }else{
      title.textContent=shadeNames[A.shade];
      if(!wx.cycle||A.shadeInfo&&A.shadeInfo!=='RH only')legend.textContent=wx.cycle?A.shadeInfo:'Choose a wind time';
      else legend.innerHTML=A.shade==='wet'?'<b class="moist">Moist</b>  <b class="dry">Dry</b>  '+(A.shadeInfo||'<b class="flux">Converging</b>'):
          '<b class="good">Good</b>  <b class="fair">Moderate</b>  <b class="poor">Low</b>  <b>N/A</b>';
    }
  }
  function clearSmartView(){
    if(A.loop){stopLoop(true);return;}
    A.track=null;A.route=null;setShade('');
  }
  $('smartClose').onclick=clearSmartView;
  $('smartLabelBox').onclick=()=>{if(A.loop)pauseLoop();else if(A.track)sheet('tracker');else sheet('smart');};
  function drawSmart(screen,boxes,w,h,scale){
    if(!wx.cycle)return;
    if(A.map)plotSatellite('smart',A.map);
    const proj=p=>screen(sphere(p.lon,p.lat));
    function line(a,b,c,width,dash=[]){
      if(!a||!b)return;
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.setLineDash(dash);
      ctx.lineWidth=width+3;ctx.strokeStyle='#031426dc';ctx.stroke();ctx.lineWidth=width;ctx.strokeStyle=c;ctx.stroke();ctx.setLineDash([]);
    }
    function arrow(a,b,c,z=8){
      if(!a||!b)return;
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      for(const sign of [-1,1]){
        const d=angle+.54*sign;line([b[0]-z*Math.cos(d),b[1]-z*Math.sin(d)],b,c,2.3);
      }
    }
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    if(A.track){
      const track=A.track.points;
      const timeTag=(pt,label,col)=>{
        if(!pt)return;
        ctx.font='700 11px system-ui';ctx.textBaseline='middle';ctx.textAlign='center';
        const wide=ctx.measureText(label).width/2+5;
        for(const dy of [-21,22]){
          const x=pt[0],y=pt[1]+dy,q=[x-wide,y-10,x+wide,y+10];
          if(q[0]<0||q[2]>w||q[1]<0||q[3]>h||boxes.some(b=>q[0]<b[2]&&q[2]>b[0]&&q[1]<b[3]&&q[3]>b[1]))continue;
          ctx.lineWidth=4;ctx.strokeStyle='#021321';ctx.strokeText(label,x,y);ctx.fillStyle=col;ctx.fillText(label,x,y);boxes.push(q);break;
        }
      };
      for(let i=1;i<track.length;i++)line(proj(track[i-1]),proj(track[i]),'#f8fcff',3.4,[1,7]);
      if(A.track.tip){
        const a=proj(track[0]),b=proj(A.track.tip);
        line(a,b,'#ffcc62',3.2,[6,5]);arrow(a,b,'#ffcc62',10);
        if(b)boxes.push([b[0]-11,b[1]-10,b[0]+11,b[1]+10]);
      }
      for(let j=track.length-1;j>=0;j--){
        const xy=proj(track[j]);if(!xy)continue;
        const [x,y]=xy,r=j?5:15;
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=j?'#cbfff3':'#091824';
        ctx.fill();ctx.lineWidth=2.8;ctx.strokeStyle=j?'#092d3e':symbols[track[j].kind][2];ctx.stroke();
        ctx.font='bold 14px system-ui';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
        if(!j)ctx.fillText(glyph(track[j]),x,y);
        boxes.push([x-r-2,y-r-2,x+r+2,y+r+2]);
      }
      if(A.track.tip)timeTag(proj(A.track.tip),'+6h ?','#ffdf88');
      if(track.length>1)timeTag(proj(track.at(-1)),'−'+(track.length-1)*6+'h','#d6fff7');
    }
    if(A.shade==='wet'&&A.mapData){
      const d=A.mapData,l=wx.cycle.level,target=focusPoint(),start=proj(target),paths=[];
      if(start&&start[0]>0&&start[0]<w&&start[1]>0&&start[1]<h)paths.push(target);
      const cam=camera(),gap=scale<420?12:scale<1200?6:scale<2600?3:1;
      const x0=Math.round(cam[0]/gap)*gap,y0=Math.round(cam[1]/gap)*gap;
      for(let dy=-7;dy<=7;dy++)for(let dx=-6;dx<=6;dx++){
        const pt={lon:wrapLon(x0+dx*gap),lat:y0+dy*gap};
        if(Math.abs(pt.lat)>80)continue;
        const p=proj(pt);if(!p||p[0]<22||p[0]>w-17||p[1]<70||p[1]>h-35)continue;
        if(start&&Math.hypot(start[0]-p[0],start[1]-p[1])<72)continue;
        paths.push(pt);
      }
      for(const pt of paths){
        const i=M.index(pt.lon,pt.lat),wet=M.moisture(d,l,i),flow=M.wind(d,l,i);
        if(!flow||flow.speed<2||!wet.zone||pt!==target&&wet.zone===4)continue;
        const color=['','#6df6ff','#ffb46d','#f7a4ff','#e9f2ff'][wet.zone];
        const v=M.upstream(d,l,pt,pt===target?22:8).map(proj);
        if(v.length<2||!v[1]||!v[0])continue;
        ctx.beginPath();ctx.moveTo(...v[0]);
        for(let j=1;j<v.length;j++){
          if(!v[j]||Math.hypot(v[j][0]-v[0][0],v[j][1]-v[0][1])>(pt===target?152:44))break;
          ctx.lineTo(...v[j]);
        }
        ctx.lineWidth=pt===target?5:3.4;ctx.strokeStyle='#052033cd';ctx.stroke();
        ctx.lineWidth=pt===target?3:1.7;ctx.strokeStyle=color;ctx.stroke();arrow(v[1],v[0],color,pt===target?10:6);
      }
    }
    ctx.restore();
  }

  function chooseSystems(d,scans,focus,stamp){
    const month=new Date(stamp).getUTCMonth()+1,monsoon=month>=6&&month<=9,candidates={};
    const regional=(f,w,e,s,n)=>f.lon>=w&&f.lon<=e&&f.lat>=s&&f.lat<=n;
    const near=(f,l,k,km=370)=>M.nearestCore(scans[l]?.features,f,k,km);
    function add(type,f,l,evidence,quality){
      const km=M.distance(f,focus);
      if(km>2450)return;
      const score=quality/(1+km/950);
      if(!candidates[type]||score>candidates[type].score)candidates[type]={type,km,score,f,l,evidence};
    }
    for(const f of scans[0]?.features||[]){
      if(!f.direct||!['low','trough'].includes(f.kind))continue;
      const i=M.index(f.lon,f.lat),rh=d.h850?.[i],t=d.t0?.[i]-273.15,pw=d.water?.[i];
      const moist=rh>=60&&pw>=37&&M.valid(d,850,i);
      if(f.kind==='low'){
        if(monsoon&&regional(f,60,98,10,31)&&moist&&near(f,850,'low')&&near(f,700,'low',450))
          add('Monsoon low',f,0,f.value.toFixed(1)+' hPa · 850 aur 700 hPa par bhi gardish. PWAT '+Math.round(pw)+' mm.',f.score);
        if(month>=4&&month<=9&&regional(f,42,81,20,38)&&t>=35&&d.h0?.[i]<46&&!near(f,500,'low')&&scans[500])
          add('Heat low',f,0,Math.round(t)+'°C · Garam, khushk satah par low. Paas 500 hPa par low ka ishara nahi mila.',f.score);
      }else if(monsoon&&regional(f,62,94,17,32)&&moist&&Math.abs(f.path.at(-1)[0]-f.path[0][0])>=4&&
        (near(f,850,'trough',500)||near(f,850,'low',500)))
        add('Monsoon trough',f,0,'Pressure ki lambi patti ke paas 850 hPa par cyclonic flow aur '+Math.round(rh)+'% RH.',f.score);
    }
    for(const l of [850,700,500]){
      for(const f of scans[l]?.features||[]){
        if(f.kind==='low'&&near(f,l===850?700:850,'low',330))
          add('Cyclonic circulation',f,l,'Do ya zyada wind levels par qareebi markaz. Surface low ki alag tasdeeq chahiye.',f.score);
        if(l===500&&['trough','low'].includes(f.kind)&&regional(f,44,82,25,44)){
          const i=M.index(f.lon,f.lat-3),west=M.wind(d,500,i),jet=M.wind(d,250,i);
          if(west?.u>=7&&jet?.u>=20&&near(f,250,'trough',600))
            add('Western disturbance',f,500,'500 hPa cyclonic bend, upar trough aur maghribi flow. Western disturbance ka mumkin ishara.',f.score);
        }
      }
    }
    // Location-specific transport and jet signals are sampled on the visible region's wider surroundings.
    for(let y=-19;y<=19;y++)for(let x=-22;x<=22;x++){
      const f={lon:M.wrap(Math.round(focus.lon)+x),lat:Math.round(focus.lat)+y};
      if(Math.abs(f.lat)>76||M.distance(f,focus)>2250)continue;
      const i=M.index(f.lon,f.lat),wind=M.wind(d,250,i);
      if(wind?.speed>=30){
        const path=M.upstream(d,250,f,17);
        const support=path.filter(p=>M.wind(d,250,M.index(p.lon,p.lat))?.speed>=28);
        if(support.length>=14)add('Jet stream',f,250,'250 hPa par tez hawa ki musalsal patti, taqreeban '+Math.round(wind.speed*3.6)+' km/h.',wind.speed);
      }
      if(regional(f,57,77,19,31)&&d.h850?.[i]>=65&&d.water?.[i]>=35){
        const v=M.wind(d,850,i);
        if(v&&v.speed>5&&v.v>1){
          const path=M.upstream(d,850,f,27);
          const marine=path.filter(p=>regional(p,57,69.5,10,23.5)&&(d.ground?.[M.index(p.lon,p.lat)]||0)===0);
          if(marine.length>=5&&marine.some(p=>d.h850?.[M.index(p.lon,p.lat)]>=65))
            add('Arabian Sea moisture',f,850,'850 hPa ka nam flow Arabian Sea ki taraf se hai. RH '+Math.round(d.h850[i])+'%.',v.speed);
        }
      }
      for(const l of [700,500]){
        const v=M.wind(d,l,i),rh=d['h'+l]?.[i];
        if(!v||v.speed<8||!(rh>=40&&rh<78))continue;
        const trail=M.upstream(d,l,f,12);if(trail.length<9)continue;
        const src=trail.at(-1),rh0=d['h'+l]?.[M.index(src.lon,src.lat)];
        if(rh0<=26&&rh-rh0>=25)add('Dry air intrusion',f,l,'Rukh ke peechay '+Math.round(rh0)+'% RH aur yahan '+Math.round(rh)+'% RH. Khushk hawa ka mumkin dakhla.',v.speed*(rh-rh0));
      }
    }
    return Object.values(candidates).sort((a,b)=>a.km-b.km);
  }
  function verticalStructure(scans,pt){
    const centers=[],priority=[0,850,700,500,250];
    let anchor=null,dist=1200;
    for(const level of priority)for(const f of scans[level]?.features||[]){
      if(f.kind!=='low'&&f.kind!=='high')continue;
      const r=M.distance(f,pt)+(level===250?220:0);
      if(r<dist){dist=r;anchor={f,level};}
    }
    if(!anchor)return null;
    for(const level of priority){
      const q=M.nearestCore(scans[level]?.features,anchor.f,anchor.f.kind,350);
      if(q)centers.push({l:level,f:q});
    }
    return {anchor,centers};
  }
  async function buildTrack(c,anchor,valid,progress){
    const points=[anchor];
    for(let k=1;k<=4;k++){
      if(!valid())return null;
      progress(k);
      const prev=await scanAt(contextAt(c,c.level,-6*k),!!anchor.direct);
      if(!valid())return null;
      if(!prev)break;
      const match=M.match(points,prev.features);
      if(!match)break;
      points.push(match);
    }
    return {points,tip:M.trend(points)?.guess||null,level:c.level,stamp:c.stamp};
  }
  function showTrack(t){
    setShade('');A.track=t;syncSmartBar();requestDraw(true);
    const [f]=t.points;
    const radius=Math.max(200,...t.points.map(a=>M.distance(a,f)));
    const r=Math.round(Math.max(460,Math.min(2700,host.clientWidth*.37*6371/radius)));
    gotoCamera(f,r);
  }
  function gotoCamera(f,r){
    const parts=location.hash.slice(1).split('/').filter(z=>!z.startsWith('loc=')&&!z.startsWith('orthographic='));
    parts.push('orthographic='+f.lon.toFixed(3)+','+f.lat.toFixed(3)+','+r);
    location.hash=parts.join('/');
  }
  function onSystem(row){
    A.selected={...row,stamp:wx.cycle.stamp};
    const top=row.l?'isobaric/'+row.l+'hPa':'surface/level';
    let path=location.hash.slice(1).replace(/\/wind\/(surface\/level|isobaric\/\d+hPa)/,'/wind/'+top);
    path=path.split('/').filter(z=>!z.startsWith('loc=')&&!z.startsWith('orthographic=')&&!z.startsWith('overlay=')).join('/');
    const pos=row.f.lon.toFixed(3)+','+row.f.lat.toFixed(3);
    location.hash=path+'/orthographic='+pos+',1300/loc='+pos;
    if(!wx.analysis)setAnalysis(true);
  }

  const dayISO=t=>new Date(t).toISOString().slice(0,10);
  const timeOnly=t=>new Date(t).toISOString().slice(11,16)+' UTC';
  const number=(x,digits=0,unit='')=>Number.isFinite(x)?x.toFixed(digits)+unit:'—';
  const coords=f=>Math.abs(f.lat).toFixed(2)+'°'+(f.lat<0?'S':'N')+'  '+Math.abs(f.lon).toFixed(2)+'°'+(f.lon<0?'W':'E');
  const heightNames=[850,700,500,250].map(l=>'geopotential_height_'+l+'hPa');
  const archiveCache=new Map();
  async function archiveText(url,signal){
    const v=archiveCache.get(url);
    if(v&&Date.now()-v.time<1200000)return v.text;
    const text=await fetchText(url,signal);
    if(!signal.aborted)remember(archiveCache,url,{text,time:Date.now()},7);
    return text;
  }
  async function fetchText(url,signal){
    return new TextDecoder().decode(await bytesAt(url,signal,17900));
  }
  async function heights(c,pt,signal){
    const t=c.stamp,day=dayISO(t),hourKey=new Date(t).toISOString().slice(0,16);
    if(t<Date.UTC(2021,0,1))return null;
    const hostName=Date.now()-t>4*864e5?'historical-forecast-api':'api';
    const requested=[...heightNames];
    if([1000,70,10].includes(c.level))requested.push('geopotential_height_'+c.level+'hPa');
    const url='https://'+hostName+'.open-meteo.com/v1/forecast?latitude='+pt.lat.toFixed(1)+'&longitude='+pt.lon.toFixed(1)+'&start_date='+day+'&end_date='+day+'&hourly='+requested.join(',')+'&models=gfs_global';
    try{
      const obj=JSON.parse(await fetchText(url,signal)),j=obj.hourly.time.indexOf(hourKey);
      if(j<0||obj.utc_offset_seconds!==0)return null;
      const out={};
      for(const name of requested)if(obj.hourly_units[name]==='m'&&Number.isFinite(obj.hourly[name][j]))
        out[Number(name.match(/\d+/)[0])]=obj.hourly[name][j];
      return out;
    }catch(_){return null;}
  }
  function airportList(pt,stamp){
    const ymd=Number(dayISO(stamp).replace(/-/g,''));
    const rows=[];
    const yr=new Date(stamp).getUTCFullYear(),mon=new Date(stamp).getUTCMonth();
    for(const [icao,id,lon,lat,from,to,rec] of atlas.stations||[]){
      if(from>ymd||to<Math.min(ymd,20250101)||Math.abs(lat-pt.lat)>1.2)continue;
      const km=M.distance(pt,{lon,lat});
      const active=yr>=2020&&yr<=2025&&!!(rec?.[yr-2020]&(1<<mon));
      if(km<=90)rows.push({icao,id,lon,lat,km,to,active});
    }
    rows.sort((a,b)=>Number(b.active)-Number(a.active)||a.km-b.km||b.to-a.to);
    return rows.filter((s,i)=>rows.findIndex(j=>j.icao===s.icao)===i);
  }
  function metarRow(text,station,t){
    const list=[];
    for(const line of text.split('\n')){
      const [id,date,...parts]=line.trim().split(',');
      if(!date||!parts.length)continue;
      const time=Date.parse(date.replace(' ','T')+'Z'),body=parts.join(',').split(/\b(?:TEMPO|BECMG|NOSIG|RMK|PROB\d\d)\b/)[0].trim();
      const diff=Math.abs(time-t);
      if(!(diff<=45*60000)||!body.includes(station.icao)||!/\b\d{6}Z\b/.test(body)||/\bNIL\b/.test(body))continue;
      const rain=/(?:^|\s)[+-]?(?:SH|TS|FZ)?(?:RA|DZ|RASN|SNRA|RAGR|RAGS|RADZ|DZRA)(?:\s|$)/.test(body);
      if(!rain&&!/\b(?:\d{4}|CAVOK|\d+SM)\b/.test(body))continue;
      list.push({time,diff,body,rain,station});
    }
    return list.sort((a,b)=>a.diff-b.diff)[0]||null;
  }
  async function stationReading(stations,t,signal){
    const chosen=stations.slice(0,2);
    if(!chosen.length)return null;
    const start=new Date(t-(new Date(t).getUTCHours()===0?hour:0)),end=new Date(t+864e5);
    const v=(d,n)=>'&year'+n+'='+d.getUTCFullYear()+'&month'+n+'='+(d.getUTCMonth()+1)+'&day'+n+'='+d.getUTCDate();
    const id=chosen.map(s=>s.icao.startsWith('K')&&s.lon< -65?s.icao.slice(1):s.icao).map(encodeURIComponent).join('&station=');
    const url='https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station='+id+'&data=metar'+v(start,1)+v(end,2)+'&tz=Etc%2FUTC&format=onlycomma&latlon=no&elev=no&missing=M&trace=T&direct=no&report_type=3';
    try{
      const csv=await archiveText(url,signal);
      return chosen.map(s=>metarRow(csv,s,t)).find(row=>row)||null;
    }catch(_){return null;}
  }
  async function dailyStation(s,t,signal){
    if(!s)return null;
    const day=dayISO(t),file=day.slice(0,4)+'/'+s.id+'.csv';
    for(const base of ['https://www.ncei.noaa.gov/data/global-summary-of-the-day/access/','https://noaa-gsod-pds.s3.amazonaws.com/']){
      if(signal.aborted)return null;
      try{
        const csv=await archiveText(base+file,signal),line=csv.split('\n').find(row=>row.startsWith('"'+s.id+'","'+day+'"'));
        if(!line)return null;
        const cells=line.trim().slice(1,-1).split('","'),names=csv.split('\n')[0].trim().slice(1,-1).split('","');
        const val=+cells[names.indexOf('PRCP')],flag=cells[names.indexOf('PRCP_ATTRIBUTES')];
        if(!Number.isFinite(val)||val<0||val>=99.99||!['A','B','C','D','E','F','G'].includes(flag))return null;
        return {mm:val*25.4,full:['D','F','G'].includes(flag),station:s};
      }catch(_){}
    }
    return null;
  }
  // Decode only the published IMERG colour bins. A transparent cell may mean missing data.
  function precipBin(rgb){
    let best=81,out=null;
    for(const [packed,lower,kind] of atlas.gpm){
      const dist=(rgb[0]-(packed>>16))**2+(rgb[1]-((packed>>8)&255))**2+(rgb[2]-(packed&255))**2;
      if(dist<best){best=dist;out={lower,kind};}
    }
    return out;
  }
  async function imergAt(pt,t,signal){
    if(t>Date.now()||Math.abs(pt.lat)>88||Math.abs(pt.lon)>178)return null;
    // Align centers to the native 0.1° grid. Sample a small window for spatial context.
    const lon=Math.floor(pt.lon*10)/10,lat=Math.floor(pt.lat*10)/10;
    const rect={left:(lon-1).toFixed(1),right:(lon+1.1).toFixed(1),bottom:(lat-1).toFixed(1),top:(lat+1.1).toFixed(1),nx:21,ny:21};
    const source={family:'nasa',key:'IMERG_Precipitation_Rate_30min'};
    try{
      const b=await bytesAt(rasterURL(source,rect,t),signal,24000),bm=await createImageBitmap(new Blob([b],{type:'image/png'}));
      if(bm.width!==21||bm.height!==21){bm.close();return null;}
      const cv=document.createElement('canvas');cv.width=cv.height=21;
      const cx=cv.getContext('2d');cx.drawImage(bm,0,0);bm.close();
      const data=cx.getImageData(0,0,21,21).data;
      let center=null,near=0,count=0;
      for(let i=0;i<441;i++){
        if(data[4*i+3]<240)continue;
        const bin=precipBin(data.subarray(i*4,i*4+3));if(!bin)continue;
        count++;
        if(i===220)center=bin;
        if(bin.kind===1&&M.distance(pt,{lon:lon+.05+(i%21-10)*.1,lat:lat+.05+(10-Math.floor(i/21))*.1})<=25)near++;
      }
      return {center,near,count};
    }catch(_){return null;}
  }
  async function observationPack(c,pt,signal){
    const t=c.stamp,stations=airportList(pt,t),sat=imergAt(pt,t,signal);
    const [met,daily]=await Promise.all([stationReading(stations,t,signal),dailyStation(stations[0],t,signal)]);
    const backup=(!daily&&stations[1]&&!signal.aborted)?await dailyStation(stations[1],t,signal):null;
    return {met,daily:daily||backup,sat:await sat,station:stations[0]};
  }
  function comparisonLog(d,met,stamp){
    if(!met)return null;
    const st=met.station,i=M.index(st.lon,st.lat),zone=M.potential(d,i).zone;
    if(!zone)return null;
    let rows=[];
    try{rows=JSON.parse(localStorage.getItem('swd.cases1')||'[]');if(!Array.isArray(rows))rows=[];}catch(_){}
    const k=st.icao+'/'+met.time;
    if(!rows.some(r=>r.key===k))rows.unshift({key:k,zone,rain:met.rain,stamp});
    rows=rows.slice(0,180);
    try{localStorage.setItem('swd.cases1',JSON.stringify(rows));}catch(_){}
    return {zone,rows};
  }

  // Move Earth's own time selection. Wait for the matching wind clock and all enabled images.
  function loopOptions(){
    textRow('Satellite time-lapse',true);
    const row=document.createElement('div');row.className='wide loopChoices';
    for(const n of [3,6,12,24]){
      const b=document.createElement('button');b.textContent=n+'h';b.dataset.hours=n;
      b.disabled=!wx.cycle||wx.cycle.stamp>Date.now();
      b.onclick=()=>{close();playLoop(n);};row.append(b);
    }
    box.append(row);
    textRow('Pichlay ghantay chalayen. Har frame ke liye saath wali wind ka waqt bhi badlega. Off ho to Cloud + Rain dikhayenge.');
  }
  function windDate(t){
    const x=new Date(t).toISOString();
    return x.slice(0,10).replace(/-/g,'/')+'/'+x.slice(11,13)+x.slice(14,16)+'Z';
  }
  function chooseTime(t){
    location.hash=location.hash.slice(1).replace(/^(?:current|\d{4}\/\d\d\/\d\d\/\d{4}Z)/,t);
  }
  function startFrame(o){
    if(A.loop!==o)return;
    o.t=o.steps[o.i];o.started=Date.now();o.visible=0;o.message='Loading…';
    resetPictures();chooseTime(windDate(o.t));syncSmartBar();
    warmFrame(o,o.t);setTimeout(()=>warmFrame(o,o.steps[o.i+1]),800);
    clearInterval(o.timer);o.timer=setInterval(()=>frameTick(o),260);
  }
  function frameTick(o){
    if(A.loop!==o||o.paused||moving||panel)return;
    if(document.hidden){o.started=Date.now();return;}
    const c=wx.cycle;
    const want=['cloud','rain'].filter((_,j)=>o.mask&(1<<j));
    const items=want.map(t=>wx.imagery[t]);
    const settled=c&&c.stamp===o.t&&c.level===o.level&&$('notice').hidden&&items.every(x=>x.stamp===o.t&&x.status&&x.status!=='loading');
    const snapped=c&&c.level===o.level&&c.stamp!==o.t&&Date.now()-o.started>3800&&$('notice').hidden;
    if(settled||snapped||Date.now()-o.started>34000){
      if(!o.visible){
        o.visible=Date.now();
        o.message=!settled?'Skipped · time':items.every(i=>i.status==='ready')?timeOnly(o.t):items.some(i=>i.status==='ready')?'Partial · '+timeOnly(o.t):'No frame';
        if(settled&&items.some(i=>i.status==='ready'))o.good++;
        syncSmartBar();
      }else if(Date.now()-o.visible>1650){
        o.i++;
        if(o.i>=o.steps.length){
          if(!o.good){stopLoop(true);toast('No matching satellite frames for this time.');return;}
          o.i=0;o.good=0;
        }
        startFrame(o);
      }
    }
  }
  function playLoop(n){
    const c=wx.cycle;if(!c||A.loop)return;
    const start=location.hash.slice(1).split('/wind/')[0],steps=[];
    const step=n>=12||c.stamp<Date.UTC(2019,5,1)?3:1;
    for(let k=n;k>=0;k-=step)steps.push(c.stamp-k*hour);
    const loop={start,steps,level:c.level,images:new Map(),abort:new AbortController(),prevSat:wx.sat,prevAnalysis:wx.analysis,prevShade:A.shade,mask:wx.sat||3,i:0,good:0,paused:false};
    clearSmartView();A.loop=loop;setAnalysis(false);setSatellite(loop.mask);startFrame(loop);
  }
  function pauseLoop(){
    const o=A.loop;if(!o)return;o.paused=!o.paused;o.started=Date.now();
    if(o.visible)o.visible=Date.now();syncSmartBar();
  }
  function stopLoop(restore){
    const o=A.loop;if(!o)return;clearInterval(o.timer);o.abort.abort();o.images.clear();A.loop=null;
    if(restore)chooseTime(o.start);
    setSatellite(o.prevSat);setAnalysis(o.prevAnalysis);setShade(o.prevShade);syncSmartBar();requestDraw(true);
  }
  $('loopPause').onclick=pauseLoop;
  // Retain only a bounded set of compressed loop images, keyed by complete UTC WMS URL.
  function frameBytes(url,signal){
    const o=A.loop;if(!o)return bytesAt(url,signal,20500);
    if(o.images.has(url))return o.images.get(url);
    const task=bytesAt(url,o.abort.signal,20500).then(data=>{
      if(data.byteLength<8||new DataView(data).getUint32(0)!==0x89504e47)throw Error('Missing frame');
      if(data.byteLength>1700000)o.images.delete(url);
      return data;
    }).catch(e=>{o.images.delete(url);throw e;});
    remember(o.images,url,task,14);
    return task;
  }
  function warmFrame(o,t){
    const cam=camera();if(!t||!cam||A.loop!==o||moving)return;
    const rect=envelope(cam,host.clientWidth,host.clientHeight);
    for(const type of ['cloud','rain']){
      if(!(o.mask&(type==='cloud'?1:2)))continue;
      const src=sources(type,{stamp:t},cam)[0];
      if(src)frameBytes(rasterURL(src,rect,t),o.abort.signal).catch(()=>{});
    }
  }

  const smartTitles={smart:'Smart Analysis',city:'City impact',column:'Wind profile',history:'Check observations',systems:'Weather systems',tracker:'System track',guide:'Map guide'};
  const levelText=l=>l?l+' hPa':'Surface';
  const atPlace=f=>f.name||coords(f);
  function focusPoint(){
    const p=point(),cam=camera();
    if(p){
      const t=nearest(p,15);
      return {lon:wrapLon(p[0]),lat:p[1],name:t?(t.km>2?t.km+' km from ':'')+t.city[0]:null};
    }
    if(!cam||Math.abs(wrapLon(cam[0])-70)<.4&&Math.abs(cam[1]-17.92)<.4&&cam[2]<1200){
      const city=atlas?.towns?.find(c=>c[0]==='Karachi'&&c[1]==='PK');
      return {lon:city?.[2]||67.01,lat:city?.[3]||24.86,name:'Karachi'};
    }
    const t=nearest([cam[0],cam[1]],15);
    return {lon:wrapLon(cam[0]),lat:cam[1],name:t?.city?.[0]||'Map centre'};
  }
  function tag(parent,n,txt,cls=''){
    const el=document.createElement(n);el.className=cls;if(txt!=null)el.textContent=txt;parent.append(el);return el;
  }
  const wide=(cls,t)=>tag(box,'div',t,'wide '+cls);
  const smallNote=t=>wide('note alt',t);
  const groupLabel=t=>wide('sectionLabel',t);
  function backToHub(){
    choice('Smart Analysis','prev',()=>sheet('smart'),undefined,true).classList.add('linkRow');
  }
  function card(heading,value,detail,color){
    const el=wide('panelCard highlight');tag(el,'b',heading);
    const v=tag(el,'strong',value);if(color)v.style.color=color;
    if(detail)tag(el,'small',detail);return el;
  }
  function reportLine(title,detail,value,fn){
    const row=tag(box,fn?'button':'div',null,'reportLine wide');
    const a=tag(row,'span');tag(a,'b',title);if(detail)tag(a,'small',detail);
    if(value)tag(row,'span',value,'value');
    if(fn){row.insertAdjacentHTML('beforeend',icon('next'));row.onclick=fn;}
    return row;
  }
  function metrics(rows){
    const grid=wide('quant');for(const [k,v] of rows){const a=tag(grid,'div',k);tag(a,'b',v);}
  }
  function smartHome(){
    const pt=focusPoint(),c=wx.cycle;
    const seg=wide('segmented');
    for(const mode of ['Beginner','Expert']){
      const b=tag(seg,'button',mode);b.setAttribute('aria-pressed',String((mode==='Expert')===A.expert));
      b.onclick=()=>{A.expert=mode==='Expert';try{localStorage.setItem('swd.expert',A.expert?'yes':'no');}catch(_){}
        box.replaceChildren();smartHome();};
    }
    if(c)wide('smartHead',c.name+'   ·   '+utcLabel(c.stamp));
    else smallNote('Air mode mein date aur wind layer select karein.');
    const city=choice(atPlace(pt),'pin',()=>sheet('city'),undefined,true);
    city.insertAdjacentHTML('beforeend',icon('next'));city.classList.add('mainPlace');city.disabled=!c;
    tag(city.querySelector('span'),'small','City impact  ·  Winds & rain potential');
    for(const [key,title,sub,g] of [
      ['wet','Moisture','Moist & dry winds','drop'],['zones','Rain potential','Favourable areas','rain'],
      ['column','Wind profile','Surface to 250 hPa','layers'],['systems','Weather systems','Scan this region','globe'],
      ['tracker','System track','Past 24h & direction','trace'],['history','Verify','Satellite & station','verify']
    ]){
      const on=key==='tracker'?!!A.track:A.shade===key;
      const el=choice(title,g,()=>{
        if(key==='wet'||key==='zones'){A.track=null;setShade(on?'':key);}
        else{A.anchor=null;sheet(key);}
      },key==='wet'||key==='zones'||on?on:undefined);
      el.dataset.action=key;el.disabled=!c;el.classList.add('actionCard');
      tag(el.querySelector('span'),'small',on&&(key==='wet'||key==='zones')?'On · Tap to remove':sub);
    }
    choice('Map details','info',()=>sheet('explain'));
    choice('Change city','find',()=>sheet('brand'));
    choice('How to read this map','map',()=>sheet('guide'),undefined,true).classList.add('linkRow');
    if(A.shade||A.track||wx.analysis||wx.sat)choice('Wind only','wind',()=>{clearSmartView();setAnalysis(false);setSatellite(0);},undefined,true);
  }
  function guide(){
    backToHub();
    smallNote('Analysis se L, H, trough aur gardish ke nishaan on ya off karein. Nishaan par tap se uski tafseel khulegi. Map par koi jagah chun kar City impact khol sakte hain.');
    for(const [heading,cls,txt] of [
      ['Moist · Dry · Converging','moist','Neela RH 70% ya zyada, bhoora 35% ya kam. Baingani jagah par nam hawa ka flux milta hai. Teer hawa ka rukh hai, pani ke asal source ki tasdeeq nahi.'],
      ['Rain potential','good','Hara favourable, peela moderate, surkh kam imkaan. Grey ka matlab data adhoora hai. Ye GFS se barish ke liye mahaul ka andaza hai, percentage nahi.'],
      ['Past and possible path','fair','Safed dots pichlay 6 ghantay ke waqfon par model ke markaz hain. Peela teer pichli raftaar se mumkin +6h rukh hai.'],
      ['L? · H? · T? · R?','flux','Sawal ka nishaan hawa se andaza dikhata hai. L aur H baghair sawal ke sirf sea-level pressure se bante hain.'],
      ['Data and safety','', 'Ye tajribati analysis hai. Official warnings ke liye apne mausam ke idaray ko dekhein. Satellite aur station record der se ya adhoore aa sakte hain.']
    ]){const el=wide('panelCard');tag(el,'b',heading,cls);tag(el,'small',txt);}
    smallNote('Expert profile ke liye point ko 0.1° tak round kar ke Open-Meteo par height mangi jaati hai. Verify ke liye maqam ke qareeb satellite image aur airport data mangte hain. GPS permission istemal nahi hoti.');
    choice('Data sources','external',()=>sheet('sources'),undefined,true);
  }
  function openSmart(id){
    if(id==='smart')return smartHome();
    if(id==='guide')return guide();
    const c=wx.cycle,pt=focusPoint(),view=++A.view;
    const alive=()=>view===A.view&&panel===id&&wx.key===c?.key;
    backToHub();
    if(!c||!prepared){smallNote('Select a wind time and wait for the map to load.');return;}
    const label=wide('smartHead',(id==='systems'?'Map region':id==='tracker'?c.name:atPlace(pt))+'   ·   '+utcLabel(c.stamp));
    const busy=wide('working','Reading wind and humidity…');
    function progress(t){if(alive())busy.textContent=t;}
    function ready(){if(!alive())return false;busy.remove();return true;}
    const tasks={city:cityReport,column:verticalReport,systems:systemsReport,history:verifyReport,tracker:trackReport};
    tasks[id]({c,pt,alive,progress,ready,label,signal:A.token.signal}).catch(()=>{
      if(!ready())return;
      smallNote('Is waqt ka record nahi mila. Connection, date aur layer check karein.');
      choice('Try again','reset',()=>sheet(id),undefined,true);
    });
  }
  const origin=v=>v&&v.speed>.75?compass(-v.u,-v.v):'halki hawa';
  const compactDir=v=>!v?'—':v.speed<.75?'Calm':['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(-v.u,-v.v)*4/Math.PI)+8)%8];
  const strength=v=>v?compactDir(v)+' · '+number(v.speed*3.6,0,' km/h'):'—';
  const rName=v=>!Number.isFinite(v)?'RH n/a':'RH '+number(v,0,'%');
  const ease=t=>t===0?'Data adhoora hai.':t===3?'Nami aur hawa ki harkat barish ke liye saazgar hain.':t===2?'Kuch isharay saazgar hain. Barish ki tasdeeq satellite ya station se karein.':'Barish ke liye kam isharay mil rahe hain.';
  function detailData(d,i,l){
    const q=M.moisture(d,l,i),v=M.wind(d,l,i);
    return [['CAPE',number(d.cape?.[i],0,' J/kg')],['PWAT',number(d.water?.[i],1,' mm')],['850–250 hPa shear',number(M.shear(d,i),1,' m/s')],['MSLP',number(d.pressure?.[i],1,' hPa')],['Vorticity · '+levelText(l),number(v?.vort,2,' ×10⁻⁵/s')],['Divergence',number(v?.div,2,' ×10⁻⁵/s')],['Specific humidity',number(q.q,1,' g/kg')],['Moisture flux conv.',number(q.flux,2,' g/kg/h')]];
  }
  function pointAir(d,pt,l){
    const i=M.index(pt.lon,pt.lat),v=M.wind(d,l,i);
    if(!v)return 'Is level ka wind data ya terrain clearance nahi mili.';
    const m=M.moisture(d,l,i),path=M.upstream(d,l,pt,24),source=path.at(-1),j=M.index(source.lon,source.lat);
    const dir=v.speed<=.75?'Hawa bohat halki hai.':'Hawa '+origin(v)+' se '+compass(v.u,v.v)+' ki taraf hai.';
    let text=dir+' '+(m.zone===3?'Nam hawa yahan jama ho rahi hai.':m.zone===1?'Nami zyada hai.':m.zone===2?'Hawa khushk hai.':'');
    const rh=d['h'+l]?.[j];
    if(path.length>5&&Number.isFinite(rh)){
      const km=Math.round(M.distance(pt,source));
      const sea=source.lon>=57&&source.lon<=69.5&&source.lat>=9&&source.lat<=23.5&&d.ground?.[j]===0;
      const town=nearest([source.lon,source.lat],120,1000);
      const region=sea?'Arabian Sea':town?town.city[0]+' ke qareeb':coords(source);
      text+=' Hawa jis taraf se aa rahi hai wahan '+km+' km door ('+region+') RH '+Math.round(rh)+'% hai.';
    }
    return text;
  }
  async function cityReport({c,pt,progress,ready,signal}){
    const i=M.index(pt.lon,pt.lat),l=c.level;
    const future=[3,6].map(k=>timedGrid(contextAt(c,0,k),'rain'));
    const d=await getPack(c,[...rainKeys,...A.expert?['pressure']:[],'w'+l,'h'+l,'t'+l],(n,t)=>progress('Checking city conditions  ·  '+n+' / '+t));
    if(signal.aborted)return;
    progress('Checking the next two model steps…');
    const [r3,r6]=await Promise.all(future);
    if(!ready())return;
    const p=M.potential(d,i),w=M.wind(d,l,i);
    card('Rain potential · selected time',verdict[p.zone],ease(p.zone),colors[p.zone]);
    reportLine(levelText(l)+' · '+strength(w),pointAir(d,pt,l),M.valid(d,l,i)?rName(d['h'+l]?.[i]):'');
    const low=p.l??(M.valid(d,850,i)?850:0);
    if(Number.isFinite(p.lo))reportLine(levelText(low)+' / 700 hPa',rName(p.h)+' / '+rName(p.mid)+' · '+(p.lo<-.65?'Neeche hawayen mil rahi hain.':p.lo>.65?'Neeche hawa phail rahi hai.':'Neeche mazboot convergence nahi mili.'));
    if(Number.isFinite(p.up))reportLine('Upper air · 250 hPa',p.up>.8?'Upar hawa phail rahi hai. Nami ho to uthti hawa ko madad mil sakti hai.':p.up<-.8?'Upar hawa mil rahi hai. Uthti hawa ke liye rukawat mumkin hai.':'Upar wazeh phailao nahi mila.');
    const prior=c.stamp<Date.now()-6*hour,available=[r3?.[i],r6?.[i]];
    groupLabel(prior?'Next 6h · archived model':'Next 6h · model outlook');
    metrics(available.map((v,j)=>['3h ending '+utcLabel(c.stamp+(j+1)*3*hour).slice(5,16)+'Z',number(v,1,' mm')]));
    if(available.every(Number.isFinite))smallNote('GFS ke do 3-hour steps mein kul '+number(available[0]+available[1],1,' mm')+' precipitation.'+(prior?' Ye baad ke archived steps hain. Inhein us waqt ki forecast na samjhein.':' Ye model ka andaza hai.'));
    else smallNote('Jis waqt ka model step nahi mila, us ke liye — hai.');
    if(A.expert){groupLabel('Expert · nearest GFS cell');metrics(detailData(d,i,l));}
    smallNote('Selected point · '+coords(pt)+'  ·  Regional model grid');
    choice('Wind profile','layers',()=>sheet('column'));
    choice('Verify','check',()=>sheet('history'));
    choice('Change city','find',()=>sheet('brand'),undefined,true);
  }
  async function layerScans(c,alive,progress){
    const scans={};
    for(const l of levels){
      if(!alive())return scans;
      progress('Looking for centres  ·  '+levelText(l));
      scans[l]=await scanAt(contextAt(c,l));
    }
    return scans;
  }
  function tendency(past){
    const t=M.trend(past.slice(0,2));if(!t)return '6h trend unavailable';
    const f=past[0],lim=f.direct?1.5:1.25;
    const unit=f.direct?' hPa':' m/s';
    const change=f.value-past[1].value;
    return (t.delta>=lim?'Strengthening signal':t.delta<=-lim?'Weakening signal':'Little change')+' · '+(change>0?'+':'')+number(change,1,unit)+' / 6h';
  }
  async function verticalReport({c,pt,alive,progress,ready,signal}){
    const i=M.index(pt.lon,pt.lat);
    const gh=A.expert?heights(c,pt,signal):null;
    const d=await getPack(c,[...profileKeys,'h250','t700','h'+c.level,'w'+c.level,'t'+c.level],(n,t)=>progress('Reading GFS layers  ·  '+n+' / '+t));
    const scans=await layerScans(c,alive,progress);
    if(!alive())return;
    const system=verticalStructure(scans,pt);
    let previous;
    if(system){
      const {level,f}=system.anchor;
      progress('Comparing the previous 6h…');
      const last=await scanAt(contextAt(c,level,-6),!!f.direct);
      previous=last&&M.match([f],last.features);
    }
    const z=await gh;if(!ready())return;
    if(system){
      const {f,level}=system.anchor;
      const earlier=previous?tendency([f,previous]):'Previous centre uncertain';
      const stack=system.centers.map(a=>a.l||'Surface').join(' · ');
      card(markName(f)+' · '+levelText(level),number(M.distance(pt,f),0,' km away'),geoText(f)+' · '+earlier,'#a0f6e7');
      smallNote((system.centers.length===1?'350 km mein sirf aik level par markaz mila  ·  ':'350 km mein miltay markaz  ·  ')+stack+(system.centers.some(a=>a.l)?' hPa':'')+'. Har available level alag se check hua hai.');
    }else smallNote('Qareeb koi wazeh low ya high nahi mila. Neeche har available level ki reading hai.');
    groupLabel('Wind from · '+coords(pt));
    for(const l of [...new Set([...levels,c.level])].sort((a,b)=>(b||1100)-(a||1100))){
      const v=M.wind(d,l,i),height=z?.[l];
      let txt=!M.valid(d,l,i)?'Below estimated terrain':!v?'Wind unavailable':rName(d['h'+l]?.[i])+' · '+(v.div<-.65?'Converging':v.div>.65?'Diverging':'Weak divergence signal');
      if(A.expert&&v){
        txt+=' · ζ '+number(v.vort,2)+' · div '+number(v.div,2);
        if(l)txt+=' · Z '+number(height,0,' m');
      }
      reportLine(levelText(l),txt,strength(v));
    }
    const sh=M.shear(d,i);
    if(A.expert){
      groupLabel('Expert · '+c.name);metrics(detailData(d,i,c.level));
      smallNote('ζ aur div ki unit 10⁻⁵ s⁻¹ hai. Z geopotential height hai. Open-Meteo GFS point heights alag grid se hain. — ka matlab data nahi mila.');
    }else smallNote('850 aur 250 hPa ke darmiyan wind shear '+number(sh,1,' m/s')+'. Upar aur neeche hawa ka rukh aur raftaar badal sakte hain.');
    if(system)choice('Track nearest centre','trace',()=>{A.anchor={...system.anchor.f,level:system.anchor.level};sheet('tracker');},undefined,true);
    choice('City impact','pin',()=>sheet('city'),undefined,true);
  }
  async function systemsReport({c,pt,alive,progress,ready,label}){
    const center=camera();if(!point()&&center)pt={lon:wrapLon(center[0]),lat:center[1]};
    label.textContent=coords(pt)+'  ·  '+utcLabel(c.stamp);
    const d=await getPack(c,profileKeys,(n,t)=>progress('Scanning wind & moisture  ·  '+n+' / '+t));
    const scans=await layerScans(c,alive,progress);
    if(!ready())return;
    const candidates=chooseSystems(d,scans,pt,c.stamp);
    const n=levels.filter(l=>!!scans[l]).length;
    card('Regional scan · '+n+' of 5 wind layers',candidates.length+' possible signals','Tajribati pehchaan hai. Tap kar ke mutaliqa level aur jagah dekhein.','#7ef8da');
    if(n<5||!scans[0]?.pressure||!d.h850||!d.h700||!d.water||!d.t0)smallNote('Kuch fields nahi mile. Sirf available data se nishaan nikale gaye hain.');
    for(const item of candidates){
      const f=item.f;
      reportLine(item.type+' · '+levelText(item.l),geoText(f)+' · '+item.evidence,'',()=>{close();onSystem(item);});
    }
    if(!candidates.length)smallNote('Is waqt koi mazboot match nahi mila. Date ya map centre badal kar dekhein.');
    groupLabel('What this checks');
    smallNote('South Asia mein monsoon low, monsoon trough, heat low, western disturbance aur Arabian Sea moisture. Saath mein cyclonic flow, dry air intrusion aur jet stream. Har qisam ka aik numaya match dikhaya jata hai.');
  }
  async function trackReport({c,pt,alive,progress,ready,label}){
    const target=A.anchor;A.anchor=null;
    const level=target?.level??c.level,cc=contextAt(c,level);
    label.textContent=cc.name+'  ·  '+utcLabel(c.stamp);
    let track=A.track&&!target?A.track:null;
    let anchor=target||track?.points[0];
    const current=await scanAt(cc,!anchor||!!anchor.direct);
    if(!alive())return;
    const center=camera();if(!point()&&center)pt={lon:wrapLon(center[0]),lat:center[1]};
    if(!anchor)anchor=M.nearestCore(current?.features,pt,'low',1650)||M.nearestCore(current?.features,pt,'high',1650);
    if(!anchor){
      if(!ready())return;
      smallNote('1,650 km ke andar is level par wazeh centre nahi mila. Analysis on kar ke kisi L ya H par tap karein.');
      choice('Show analysis','gauge',()=>setAnalysis(true),undefined,true);return;
    }
    if(!track)track=await buildTrack(cc,anchor,alive,n=>progress('Matching centres  ·  −'+(n*6)+'h / 24h'));
    if(!track||!ready())return;
    label.textContent=levelText(track.level)+'  ·  '+utcLabel(track.stamp);
    const events=track.points,t=M.trend(events),f=events[0];
    const movement=t?.guess?compass(M.wrap(t.guess.lon-f.lon)*Math.cos(f.lat*RAD),t.guess.lat-f.lat):'';
    card(markName(f)+' · '+cc.name,geoText(f).split(' · ')[0],t?tendency(events):'Pichla markaz bharose se match nahi hua.','#7ef8da');
    if(t){
      if(t.guess)reportLine('Possible +6h · '+number(t.km,0,' km'),'Pichli raftaar se '+movement+' ki taraf. '+coords(t.guess)+' · Ye seedha andaza hai.');
      else smallNote('Rukh ya fasla wazeh nahi. +6h teer nahi dikhaya gaya.');
      choice('Show track on map','trace',()=>{
        if(level!==c.level){
          const path=location.hash.slice(1).replace(/\/wind\/(surface\/level|isobaric\/\d+hPa)/,'/wind/'+(level?'isobaric/'+level+'hPa':'surface/level')).replace(/\/overlay=[^/]+/,'');
          location.hash=path;
          let tries=0;const poll=setInterval(()=>{
            if(++tries>120||wx.cycle?.key===cc.key){
              clearInterval(poll);if(wx.cycle?.key===cc.key)showTrack(track);else toast('Wind level unavailable.');
            }
          },240);
        }else showTrack(track);
      },undefined,true).classList.add('apply');
    }
    groupLabel('Matched centres · '+(events.length-1)*6+'h');
    events.forEach((v,n)=>reportLine(utcLabel(c.stamp-n*6*hour).slice(5),coords(v),number(v.value,1,v.direct?' hPa':' m/s')));
    smallNote((events.length<5?'Jahan record ya match mehdood tha, track wahin ruk gaya. ':'')+(f.direct?'Trend markazi pressure ki tabdeeli se hai.':'Trend gardish ke gird hawa ki raftaar se hai.')+' Ye official storm track nahi hai.');
    const others=(current?.features||[]).filter(a=>['low','high'].includes(a.kind)&&M.distance(a,f)>1&&M.distance(a,pt)<1950).sort((a,b)=>M.distance(a,pt)-M.distance(b,pt));
    if(others.length)groupLabel('Other centres');
    for(const o of others.slice(0,4))reportLine(glyph(o)+' · '+geoText(o).split(' · ')[0],coords(o),'',()=>{A.anchor={...o,level};sheet('tracker');});
  }
  async function verifyReport({c,pt,signal,ready,progress}){
    if(c.stamp>Date.now()){
      if(ready())smallNote('Future waqt ki observation abhi nahi aayi. Pichli date select karein.');return;
    }
    const [d,obs]=await Promise.all([getPack(c,rainKeys,(n,t)=>progress('Checking GFS, satellite and station  ·  '+n+' / '+t)),observationPack(c,pt,signal)]);
    if(!ready())return;
    const zone=M.potential(d,M.index(pt.lon,pt.lat)).zone,{sat,met,daily}=obs;
    card(atPlace(pt)+' · GFS environment',verdict[zone],coords(pt)+' · '+timeOnly(c.stamp),colors[zone]);
    const bin=sat?.center;
    let satValue=bin?((bin.kind===1?'Rain':'Snow')+' · ≥ '+number(bin.lower,bin.lower<1?2:1,' mm/h')):'No usable pixel';
    reportLine('NASA IMERG · '+timeOnly(c.stamp),satValue+(sat?.near?' · 25 km ke andar rain pixels mile.':!bin?' · Khali pixel se khushki ki tasdeeq nahi hoti.':''));
    if(bin)smallNote('Satellite ki half-hour image ke rang se rate ki lower limit mili. Ye gauge reading nahi hai.');
    const log=comparisonLog(d,met,c.stamp);
    if(met){
      const s=met.station;
      reportLine(s.icao+' · '+timeOnly(met.time)+' · '+number(s.km,0,' km'),(met.rain?'Station ne barish report ki.':'Is waqt station report mein barish ka code nahi mila.')+(A.expert?' '+met.body:''));
      if(log)smallNote('Station ke qareebi GFS cell ka potential · '+verdict[log.zone]);
    }else reportLine('Airport observation','90 km ke andar available stations par ±45 minutes ki report nahi mili.');
    if(daily){
      reportLine('NOAA · '+daily.station.icao+' · '+dayISO(c.stamp),daily.full?'Daily total · poore din ki reading.':'Partial daily record',number(daily.mm,1,' mm'));
    }else smallNote('NOAA daily amount · unavailable');
    if(met&&bin?.kind===1){
      smallNote(met.rain?'Satellite aur station dono mein barish ka ishara mila.':'Satellite mein is point par barish ka ishara hai. Qareebi airport par us waqt barish report nahi hui. Jagah aur reading ka waqfa farq ho sakte hain.');
    }
    if(log){
      groupLabel('Your checked station cases');
      const values=[];
      for(const zone of [3,2,1]){
        const group=log.rows.filter(r=>r.zone===zone);
        if(group.length)values.push([verdict[zone]+' · rain reported',group.filter(x=>x.rain).length+' / '+group.length]);
      }
      metrics(values);
      smallNote('Har station report aik baar gini jaati hai. Yeh us waqt ka muqabla hai. Chunay hue cases poori forecast ki accuracy nahi batate.');
      choice('Clear saved comparisons','reset',()=>{try{localStorage.removeItem('swd.cases1');}catch(_){}toast('Saved comparisons cleared.');},undefined,true);
    }
    choice('Show satellite rain','rain',()=>setSatellite(2),undefined,true);
  }
  $('pinCity').onclick=()=>{if(A.loop)stopLoop(false);sheet('city');};
  $('explain').onclick=()=>{if(A.loop)stopLoop(false);sheet('smart');};
  function pointSummary(){
    const pt=point(),row=$('pointSmart'),d=A.mapData;
    const focus=A.selected;
    let text='';
    if(pt&&d&&A.shade){
      const i=M.index(...pt);
      if(A.shade==='wet'){
        const m=M.moisture(d,wx.cycle.level,i);
        text=['No humidity data','Moist','Dry','Moisture convergence','Intermediate'][m.zone];
        if(m.zone)text+=' · '+rName(m.rh)+(A.expert?' · '+number(m.flux,2,' g/kg/h'):'');
      }else text='Rain potential · '+verdict[M.potential(d,i).zone];
    }
    if(pt&&focus&&focus.stamp===wx.cycle?.stamp&&focus.l===wx.cycle.level&&M.distance(focus.f,{lon:pt[0],lat:pt[1]})<1)
      text='Possible '+focus.type.toLowerCase()+(text?'  ·  '+text:'');
    if(row.textContent!==text){row.textContent=text;row.hidden=!text;requestDraw(true);}
  }

  refreshOverlayStatus();
  sync();
  if(local)return {
    update(){schedule();requestDraw(true);},
    data:(c,k,signal)=>field(c,k,signal),
    tap(x,y){const f=findSignal(x,y);if(f)markerPick(f);return !!f;},
    atlas:text=>bridge.swdAtlasPart?.(text,true),
    error:toast, moving:beginMove, settled:endMove,
    close(){
      clearTimeout(settle);clearTimeout(toastTimer);clearTimeout(wx.delayed);
      if(A.loop){clearInterval(A.loop.timer);A.loop.abort.abort();A.loop=null;}
      A.view++;A.revision++;A.token.abort();wipeAnalysis();resetPictures();
      cancelAnimationFrame(redrawId);host.remove();
    }
  };
  return 1;
  }
})();

'use strict';
(() => {
  const id = document.querySelector('meta[name="swd-release"]').content;
  const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let installEvent;
  function reflect() {
    document.documentElement.classList.toggle('installed-swd', installed());
  }
  reflect();
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    document.documentElement.classList.add('installed-swd');
    window.WebHost?.toast('SWD Weather installed.');
  });
  document.addEventListener('click', async event => {
    const trigger = event.target.closest('[data-install-swd]');
    if (!trigger || installed()) return;
    if (installEvent) {
      const choice = installEvent;
      installEvent = null;
      try { await choice.prompt(); await choice.userChoice; return; } catch {}
    }
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const directions = apple
      ? 'Open this page in Safari, tap Share, then Add to Home Screen. Choose Open as Web App if shown.'
      : 'Open this page in Chrome. Tap the browser menu, then Install app or Add to Home screen. On desktop, look for the install icon in the address bar.';
    window.webSheet.sheet('Install SWD Weather',
      '<p>'+directions+'</p><p>The home screen app uses the same forecasts as this website. New versions load when you reopen it online.</p>'+
      '<a class="getandroid swd-apk" href="/SWD-3.0.0.apk" download>Download SWD 3.0.0 APK for Android</a>'+
      '<a class="getandroid" href="/TMD-2.9.6.apk" download>Download legacy TMD 2.9.6 APK</a>');
  });

  // Recheck the release after resuming. Do not interrupt a sheet or an active input.
  let hiddenAt = 0, checking = false;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!hiddenAt || Date.now() - hiddenAt < 10000 || checking || navigator.onLine === false) return;
    checking = true;
    try {
      const r = await fetch('/swd-release.json', {cache:'no-store',signal:AbortSignal.timeout(7000)});
      const next = r.ok && (await r.json()).version;
      if (!next || next === id || !/^[0-9a-f]{24}$/.test(next)) return;
      if (document.hidden || !document.getElementById('overlay').hidden ||
          document.activeElement?.matches('input,textarea,select,[contenteditable="true"]')) return;
      const last = sessionStorage.getItem('swd.autoRefresh');
      if (last === next) return;
      sessionStorage.setItem('swd.autoRefresh', next);
      location.reload();
    } catch {} finally { checking = false; }
  });
})();
